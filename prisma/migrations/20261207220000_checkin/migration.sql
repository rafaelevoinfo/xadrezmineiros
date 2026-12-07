-- Check-in: o admin libera; ao iniciar, quem não fez check-in fica como ausente.
ALTER TABLE `Torneio` ADD COLUMN `checkinLiberado` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `TorneioJogador` ADD COLUMN `checkinEm` DATETIME(3) NULL,
    ADD COLUMN `ausente` BOOLEAN NOT NULL DEFAULT false;
