import { NextResponse, type NextRequest } from "next/server";
import { syncAccount } from "@/lib/accounts";
import {
  createSessionToken,
  isGoogleAuthConfigured,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const verifier = request.cookies.get(OAUTH_VERIFIER_COOKIE)?.value;
  const configured = isGoogleAuthConfigured();

  if (code && state && state === expectedState && verifier && configured) {
    let stage = "token_exchange";
    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: new URL(request.nextUrl.pathname, request.url).toString(),
          grant_type: "authorization_code",
          code_verifier: verifier,
        }),
        cache: "no-store",
      });
      if (!tokenResponse.ok) {
        let providerError: string | undefined;
        try {
          const body = (await tokenResponse.clone().json()) as { error?: unknown };
          if (typeof body.error === "string" && /^[a-z0-9_.-]{1,64}$/i.test(body.error)) {
            providerError = body.error;
          }
        } catch {
          // The provider may return a non-JSON error response.
        }
        console.error("[Google OAuth] token exchange rejected", {
          status: tokenResponse.status,
          providerError,
        });
        throw new Error("Google token exchange failed.");
      }

      const tokenData = (await tokenResponse.json()) as { access_token?: string };
      if (!tokenData.access_token) throw new Error("Google did not return an access token.");

      stage = "profile_lookup";
      const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        cache: "no-store",
      });
      if (!profileResponse.ok) throw new Error("Google profile lookup failed.");

      const profile = (await profileResponse.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      if (!profile.sub || !profile.email || profile.email_verified !== true) {
        throw new Error("Google did not return a verified email address.");
      }

      const user = {
          id: profile.sub,
          email: profile.email,
          name: profile.name || profile.email.split("@")[0],
          ...(profile.picture ? { picture: profile.picture } : {}),
      };
      stage = "account_sync";
      await syncAccount(user);
      stage = "session_creation";
      const response = NextResponse.redirect(new URL("/trips", request.url));
      response.cookies.set(
        SESSION_COOKIE,
        createSessionToken(user),
        sessionCookieOptions,
      );
      response.cookies.delete(OAUTH_STATE_COOKIE);
      response.cookies.delete(OAUTH_VERIFIER_COOKIE);
      return response;
    } catch (error) {
      const prismaCode =
        typeof error === "object" && error !== null && "code" in error &&
        typeof error.code === "string"
          ? error.code
          : undefined;
      console.error("[Google OAuth] callback failed", {
        stage,
        errorName: error instanceof Error ? error.name : "unknown",
        prismaCode,
      });
      // Return to the sign-in page without exposing provider responses or credentials.
    }
  } else {
    console.warn("[Google OAuth] callback validation failed", {
      hasCode: Boolean(code),
      hasState: Boolean(state),
      hasStateCookie: Boolean(expectedState),
      stateMatches: Boolean(state && expectedState && state === expectedState),
      hasVerifier: Boolean(verifier),
      configured,
    });
  }

  const response = NextResponse.redirect(new URL("/login?error=google", request.url));
  response.cookies.delete(OAUTH_STATE_COOKIE);
  response.cookies.delete(OAUTH_VERIFIER_COOKIE);
  return response;
}
