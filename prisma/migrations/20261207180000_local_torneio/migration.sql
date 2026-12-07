-- Local do evento. Obrigatório no cadastro; o default vazio permite adicionar a coluna
-- com torneios já existentes (o admin preenche ao editar).
ALTER TABLE `Torneio` ADD COLUMN `local` VARCHAR(255) NOT NULL DEFAULT '';
