-- Informações de inscrição e regulamento (Markdown) do torneio, ambos opcionais.
ALTER TABLE `Torneio` ADD COLUMN `inscricao` TEXT NULL,
    ADD COLUMN `regulamento` MEDIUMTEXT NULL;
