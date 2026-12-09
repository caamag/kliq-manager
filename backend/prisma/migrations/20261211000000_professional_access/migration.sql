-- Acesso do profissional: senha própria e versão da sessão
ALTER TABLE "Professional" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "Professional" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- E-mail de login único (sem diferenciar maiúsculas) entre os profissionais que têm acesso.
-- Parcial: profissionais antigos sem senha não entram na regra, então a migração não depende dos dados atuais.
CREATE UNIQUE INDEX "Professional_login_email_key" ON "Professional" (lower("email")) WHERE "passwordHash" IS NOT NULL;
