-- Categorias de classificação por torneio (regra de idade/sexo + ajustes manuais).
-- CreateTable
CREATE TABLE `Categoria` (
    `id` VARCHAR(191) NOT NULL,
    `torneioId` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(60) NOT NULL,
    `idadeMin` INTEGER NULL,
    `idadeMax` INTEGER NULL,
    `sexo` ENUM('M', 'F') NULL,
    `criadaEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Categoria_torneioId_nome_key`(`torneioId`, `nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CategoriaAjuste` (
    `categoriaId` VARCHAR(191) NOT NULL,
    `torneioJogadorId` VARCHAR(191) NOT NULL,
    `incluir` BOOLEAN NOT NULL,

    PRIMARY KEY (`categoriaId`, `torneioJogadorId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Categoria` ADD CONSTRAINT `Categoria_torneioId_fkey` FOREIGN KEY (`torneioId`) REFERENCES `Torneio`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CategoriaAjuste` ADD CONSTRAINT `CategoriaAjuste_categoriaId_fkey` FOREIGN KEY (`categoriaId`) REFERENCES `Categoria`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CategoriaAjuste` ADD CONSTRAINT `CategoriaAjuste_torneioJogadorId_fkey` FOREIGN KEY (`torneioJogadorId`) REFERENCES `TorneioJogador`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
