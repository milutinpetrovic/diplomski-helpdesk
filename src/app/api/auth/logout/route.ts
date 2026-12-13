/**
 * Fajl: src/app/api/auth/logout/route.ts
 * Svrha: POST /api/auth/logout — odjava (UC-05).
 * Uloge: svi; bez važeće sesije ruta ne radi ništa i opet vraća 204 (odjava je
 * „idempotentna“: ponovljena ili zakasnela odjava nikad ne ostavlja korisnika prijavljenog).
 * Odgovor: 204; kolačići sesije se UVEK brišu, a sesija se poništava i kod Supabase-a.
 * Povezano sa: AuthService.logout, dugme „Odjava“ (LogoutButton), Swagger (routes/auth.ts).
 */
import { withApi } from "@/lib/api/with-api";
import { getSiteUrl } from "@/lib/site-url";
import {
  clearSessionCookies,
  createClientFromBearer,
  createServerSupabaseClient,
  readBearerToken,
} from "@/lib/supabase/server";
import { AuthService } from "@/services/auth/auth-service";

/**
 * Odjava. Ranije je ruta tražila važeću sesiju: kad je token već istekao ili
 * kad Supabase nije odgovorio, ruta je vraćala grešku, kolačići su ostajali i
 * proxy je korisnika vraćao na panel („odjava nekad ne radi“).
 */
export const POST = withApi({ roles: "public" }, async ({ request }) => {
  // Korak 1: klijent u ime korisnika (Bearer token iz Swagger-a/Postman-a ili kolačić).
  const accessToken = readBearerToken(request);
  const db = accessToken ? createClientFromBearer(accessToken) : await createServerSupabaseClient();

  // Korak 2: poništavanje sesije kod Supabase-a. Greška (npr. sesija već ne postoji
  // ili mreža) ne sme da spreči odjavu u pregledaču, pa se samo beleži.
  try {
    await new AuthService(db, getSiteUrl(request)).logout(accessToken);
  } catch (error) {
    console.warn("[logout] Supabase signOut nije uspeo; kolačići se ipak brišu.", error);
  }

  // Korak 3: kolačići sesije se brišu u svakom slučaju (i kad ih Supabase nije obrisao).
  if (!accessToken) await clearSessionCookies();
});
