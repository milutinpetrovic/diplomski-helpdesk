/**
 * Fajl: src/lib/auth/auth-guard.ts
 * Svrha: AuthGuard — provera prijave i uloge na serveru (RBAC). Za svaki API
 * poziv utvrđuje ko je korisnik, da li je nalog aktivan i da li njegova uloga
 * sme da pozove rutu.
 * Koristi ga: withApi (src/lib/api/with-api.ts) za API rute, a zajedničku
 * funkciju loadSignedInProfile i server-session.ts za serverske stranice.
 * Povezano sa: Supabase klijenti (server.ts), AuthContext, ProfileService
 * (readProfile), tabela profiles (uloga i is_active), docs/05 (dijagrami
 * sekvenci, korak provere sesije).
 */
import { AuthContext } from "@/lib/auth/auth-context";
import { AppError } from "@/lib/errors/app-error";
import {
  createClientFromBearer,
  createServerSupabaseClient,
  readBearerToken,
} from "@/lib/supabase/server";
import type { DbClient } from "@/lib/supabase/types";
import type { Profile } from "@/lib/validation/profile";
import { readProfile } from "@/services/profile/profile-service";
import type { UserRole } from "@/types/domain";

/** Supabase klijent za zahtev i token (ako je stigao kroz zaglavlje Authorization). */
export interface RequestClient {
  db: DbClient;
  accessToken: string | null;
}

/**
 * Pravi Supabase klijent za dolazni zahtev:
 *   - ako postoji `Authorization: Bearer <JWT>` (Swagger, Postman) -> klijent sa tim tokenom
 *   - inače -> klijent iz kolačića sesije (aplikacija)
 */
export async function createRequestClient(request: Request): Promise<RequestClient> {
  const accessToken = readBearerToken(request);
  const db = accessToken ? createClientFromBearer(accessToken) : await createServerSupabaseClient();
  return { db, accessToken };
}

/**
 * Rezultat provere prijave:
 *   - Profile    -> prijavljen i aktivan korisnik (ceo profil iz baze)
 *   - "disabled" -> token je ispravan, ali je nalog deaktiviran (RLS ne vraća profil)
 *   - null       -> niko nije prijavljen (nema sesije, ili je token neispravan/istekao)
 */
export type SignedInProfile = Profile | "disabled" | null;

/**
 * JEDNO mesto koje utvrđuje ko je prijavljen i učitava njegov profil.
 * Koriste ga i API rute (getAuthContext ispod) i serverske stranice
 * (getCurrentUser u server-session.ts), pa obe strane proveravaju prijavu
 * na potpuno isti način.
 * Ulaz: klijent za zahtev i token (Bearer) ako je poslat.
 * Vraća: profil, "disabled" ili null (vidi SignedInProfile).
 */
export async function loadSignedInProfile({
  db,
  accessToken,
}: RequestClient): Promise<SignedInProfile> {
  // Korak 1: provera tokena kod Supabase Auth servisa (ne verujemo samo kolačiću).
  const { data, error } = accessToken
    ? await db.auth.getUser(accessToken)
    : await db.auth.getUser();
  if (error || !data.user) return null;

  // Korak 2: ceo profil JEDNIM upitom (ime, email, uloga, jezik, aktivnost).
  // Deaktiviran nalog ne vidi sopstveni red (RLS), pa tada nema profila.
  const profile = await readProfile(db, data.user.id);
  return profile ?? "disabled";
}

/**
 * Pravi AuthContext (ko je korisnik i koja mu je uloga) za servise.
 * Ulaz: profil prijavljenog korisnika (ID profila = ID korisnika u Auth-u).
 */
export function toAuthContext(profile: Profile): AuthContext {
  return new AuthContext(profile.id, profile.role, profile.locale);
}

/**
 * Utvrđuje ko je prijavljen, za API rute.
 * Vraća: AuthContext, ili null ako niko nije prijavljen.
 * Baca: ACCOUNT_DISABLED ako je nalog deaktiviran.
 */
export async function getAuthContext(client: RequestClient): Promise<AuthContext | null> {
  // Korak 1: zajednička provera prijave (ista kao na stranicama).
  const result = await loadSignedInProfile(client);
  if (result === null) return null;

  // Korak 2: deaktiviran nalog ne sme da poziva API.
  if (result === "disabled") throw new AppError("ACCOUNT_DISABLED");

  // Korak 3: AuthContext za servise.
  return toAuthContext(result);
}

/**
 * Zahteva prijavljenog korisnika sa jednom od navedenih uloga.
 * Baca: UNAUTHENTICATED (401) ako niko nije prijavljen, FORBIDDEN (403) ako
 * uloga nije dozvoljena, ACCOUNT_DISABLED (403) ako je nalog deaktiviran.
 */
export async function requireRole(
  client: RequestClient,
  roles: readonly UserRole[],
): Promise<AuthContext> {
  const auth = await getAuthContext(client);
  if (!auth) throw new AppError("UNAUTHENTICATED");
  if (!auth.hasRole(roles)) throw new AppError("FORBIDDEN");
  return auth;
}
