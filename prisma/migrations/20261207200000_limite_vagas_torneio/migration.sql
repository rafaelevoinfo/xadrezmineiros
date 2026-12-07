-- Limite de vagas (opcional; NULL = sem limite) e versão para a trava otimista das inscrições.
ALTER TABLE `Torneio` ADD COLUMN `limiteVagas` INTEGER NULL,
    ADD COLUMN `versao` INTEGER NOT NULL DEFAULT 0;
