import { createHash, randomBytes } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '#config/config.service';
import type { GoogleProfile } from '#user/user.types';

const signInUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const issuers = ['https://accounts.google.com', 'accounts.google.com'];
const timeoutMs = 10_000;

const randomText = () => randomBytes(32).toString('base64url');
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';

const claimsOf = (idToken: unknown): Record<string, unknown> => {
  try {
    return JSON.parse(
      Buffer.from(String(idToken).split('.')[1], 'base64url').toString(),
    );
  } catch {
    return {};
  }
};

// Sign in with Google: the authorization code flow with PKCE
@Injectable()
export class GoogleClient {
  constructor(private readonly config: ConfigService) {}

  private get app() {
    const id = this.config.find('googleClientId');
    const secret = this.config.find('googleClientSecret');
    if (!id || !secret)
      throw new ServiceUnavailableException('Google sign-in is not set up');

    const site =
      this.config.find('siteUrl') ??
      (process.env.NODE_ENV === 'production' ? null : 'http://localhost:3000');
    if (!site) throw new ServiceUnavailableException('siteUrl is not set');

    return {
      id,
      secret,
      redirectUri: `${site.replace(/\/+$/, '')}/auth/google/callback`,
    };
  }

  // The web app keeps state and verifier in the browser that started
  start() {
    const { id, redirectUri } = this.app;
    const state = randomText();
    const verifier = randomText();
    const url = new URL(signInUrl);
    url.search = new URLSearchParams({
      client_id: id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();

    return { url: url.toString(), state, verifier };
  }

  async getProfile(code: string, verifier: string): Promise<GoogleProfile> {
    const { id, secret, redirectUri } = this.app;
    const response = await fetch(tokenUrl, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: id,
        client_secret: secret,
        redirect_uri: redirectUri,
        code,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok)
      throw new UnauthorizedException(
        `Google refused the sign-in: ${response.status}`,
      );

    // Straight from Google over TLS, so the signature needs no check
    // (OpenID Connect Core 3.1.3.7); whom it is for and until when do
    const { id_token } = (await response.json()) as { id_token?: unknown };
    const { iss, aud, exp, sub, email, name } = claimsOf(id_token);
    if (
      !issuers.includes(String(iss)) ||
      aud !== id ||
      !(Number(exp) * 1000 > Date.now()) ||
      !isText(sub) ||
      !isText(email)
    )
      throw new UnauthorizedException('Google sent an ID token not for us');

    return {
      googleId: sub,
      email,
      name: isText(name) ? name.slice(0, 200) : email.slice(0, 200),
    };
  }
}
