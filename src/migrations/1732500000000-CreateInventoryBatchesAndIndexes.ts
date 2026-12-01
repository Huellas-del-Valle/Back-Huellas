import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CreateInventoryBatchesAndIndexes1732500000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasBatchesTable = await queryRunner.hasTable('inventory_batches');
    if (!hasBatchesTable) {
      await queryRunner.createTable(
        new Table({
          name: 'inventory_batches',
          columns: [
            {
              name: 'id',
              type: 'varchar',
              length: '36',
              isPrimary: true,
            },
            {
              name: 'product_id',
              type: 'varchar',
              length: '36',
              isNullable: false,
            },
            {
              name: 'batch_number',
              type: 'varchar',
              length: '100',
              isNullable: false,
            },
            {
              name: 'quantity',
              type: 'int',
              default: 0,
            },
            {
              name: 'expiration_date',
              type: 'date',
              isNullable: false,
            },
            {
              name: 'created_at',
              type: 'datetime',
              precision: 6,
              default: 'CURRENT_TIMESTAMP(6)',
            },
            {
              name: 'updated_at',
              type: 'datetime',
              precision: 6,
              default: 'CURRENT_TIMESTAMP(6)',
              onUpdate: 'CURRENT_TIMESTAMP(6)',
            },
          ],
        }),
        true,
      );

      await queryRunner.createIndex(
        'inventory_batches',
        new TableIndex({
          name: 'idx_inventory_batches_expiration_date',
          columnNames: ['expiration_date'],
        }),
      );

      await queryRunner.createIndex(
        'inventory_batches',
        new TableIndex({
          name: 'idx_inventory_batches_product_id',
          columnNames: ['product_id'],
        }),
      );

      const hasProductsTable = await queryRunner.hasTable('products');
      if (hasProductsTable) {
        await queryRunner.createForeignKey(
          'inventory_batches',
          new TableForeignKey({
            name: 'fk_inventory_batches_product',
            columnNames: ['product_id'],
            referencedTableName: 'products',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          }),
        );
      }
    }

    const productsTable = await queryRunner.getTable('products');
    if (productsTable) {
      const hasStockIndex = productsTable.indices.some(
        (idx) => idx.name === 'idx_products_stock',
      );
      if (!hasStockIndex) {
        await queryRunner.createIndex(
          'products',
          new TableIndex({
            name: 'idx_products_stock',
            columnNames: ['stock'],
          }),
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const productsTable = await queryRunner.getTable('products');
    if (productsTable) {
      const hasStockIndex = productsTable.indices.some(
        (idx) => idx.name === 'idx_products_stock',
      );
      if (hasStockIndex) {
        await queryRunner.dropIndex('products', 'idx_products_stock');
      }
    }

    const hasBatchesTable = await queryRunner.hasTable('inventory_batches');
    if (hasBatchesTable) {
      await queryRunner.dropTable('inventory_batches', true);
    }
  }
}
