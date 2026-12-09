-- Cancelamento pelo cliente (link do comprovante + código do agendamento)
ALTER TABLE "Appointment" ADD COLUMN "cancelledByCustomer" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Appointment" ADD COLUMN "cancelAttempts" INTEGER NOT NULL DEFAULT 0;
