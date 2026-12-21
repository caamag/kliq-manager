import { createSign } from 'crypto';
import { Logger } from '@nestjs/common';

/** Uma notificação: título e texto visíveis, e dados que o app usa ao tocar (ex.: abrir o dia na agenda) */
export type PushMessage = { title: string; body: string; data: Record<string, string> };

/** Quem entrega o push. `invalid` = tokens que o Firebase diz que não existem mais (apagar do banco). */
export interface PushSender {
  send(token: string, msg: PushMessage): Promise<'ok' | 'invalid' | 'error'>;
}

/** Token de injeção do PushSender. Nos testes, é trocado por um falso (sem rede). */
export const PUSH = Symbol('PUSH');

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

/** Conta de serviço do Firebase: o JSON baixado do console, puro ou em base64 */
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  const text = raw?.trim();
  if (!text) return null;
  try {
    const json = JSON.parse(text.startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8'));
    if (!json.project_id || !json.client_email || !json.private_key) return null;
    return { project_id: json.project_id, client_email: json.client_email, private_key: String(json.private_key).replace(/\\n/g, '\n') };
  } catch {
    return null;
  }
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString('base64url');
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/**
 * Envio pela API HTTP v1 do Firebase Cloud Messaging, sem SDK: assina um JWT com a conta de serviço,
 * troca por um access token (guardado até perto de vencer) e manda uma mensagem por aparelho.
 */
export class FcmSender implements PushSender {
  private readonly log = new Logger('Push');
  private access: { token: string; until: number } | null = null;

  constructor(
    private readonly account: ServiceAccount,
    private readonly http: typeof fetch = fetch,
  ) {}

  private async accessToken(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    if (this.access && this.access.until > now + 60) return this.access.token;
    const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = b64url(JSON.stringify({ iss: this.account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
    const signature = createSign('RSA-SHA256').update(`${header}.${claims}`).sign(this.account.private_key);
    const res = await this.http(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claims}.${b64url(signature)}` }),
    });
    if (!res.ok) throw new Error(`OAuth do Firebase recusou (${res.status})`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    this.access = { token: json.access_token, until: now + json.expires_in };
    return json.access_token;
  }

  async send(token: string, msg: PushMessage): Promise<'ok' | 'invalid' | 'error'> {
    try {
      const res = await this.http(`https://fcm.googleapis.com/v1/projects/${this.account.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await this.accessToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: msg.title, body: msg.body },
            data: msg.data,
            android: { priority: 'HIGH', notification: { channel_id: 'appointments', color: '#195609', tag: msg.data.appointmentId } },
          },
        }),
      });
      if (res.ok) return 'ok';
      const text = await res.text();
      // Aparelho desinstalou o app ou o token expirou: o Firebase responde 404 UNREGISTERED (ou 400 de token inválido)
      if (res.status === 404 || (res.status === 400 && /registration token|UNREGISTERED|INVALID_ARGUMENT/i.test(text))) return 'invalid';
      this.log.warn(`FCM ${res.status}: ${text.slice(0, 200)}`);
      return 'error';
    } catch (e) {
      this.log.warn(`Falha ao enviar push: ${(e as Error).message}`);
      return 'error';
    }
  }
}

/** Sem FIREBASE_SERVICE_ACCOUNT, as notificações ficam desligadas (o resto do Kliq funciona normalmente) */
export const pushProvider = {
  provide: PUSH,
  useFactory: (): PushSender | null => {
    const account = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
    return account ? new FcmSender(account) : null;
  },
};
