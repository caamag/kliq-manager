/**
 * Segredo que assina os tokens de login. Localmente e nos testes há um padrão;
 * em produção ele é obrigatório: sem ele, qualquer pessoa poderia forjar um login.
 */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET não definido. Configure essa variável de ambiente antes de publicar.');
  }
  return 'dev-secret-local';
}
