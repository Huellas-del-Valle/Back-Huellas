import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CreateSuppliersAndInventoryMovementsTables1732600000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasSuppliers = await queryRunner.hasTable('suppliers');
    if (!hasSuppliers) {
      await queryRunner.createTable(
        new Table({
          name: 'suppliers',
          columns: [
            { name: 'id', type: 'varchar', length: '36', isPrimary: true },
            {
              name: 'tax_id',
              type: 'varchar',
              length: '50',
              isUnique: true,
              isNullable: false,
            },
            { name: 'name', type: 'varchar', length: '150', isNullable: false },
            {
              name: 'contact_name',
              type: 'varchar',
              length: '120',
              isNullable: true,
            },
            { name: 'phone', type: 'varchar', length: '30', isNullable: false },
            { name: 'email', type: 'varchar', length: '255', isNullable: true },
            { name: 'address', type: 'varchar', length: '255', isNullable: true },
            { name: 'is_active', type: 'boolean', default: true },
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
        'suppliers',
        new TableIndex({
          name: 'idx_suppliers_tax_id',
          columnNames: ['tax_id'],
          isUnique: true,
        }),
      );
      await queryRunner.createIndex(
        'suppliers',
        new TableIndex({
          name: 'idx_suppliers_name',
          columnNames: ['name'],
        }),
      );
    }

    const hasMovements = await queryRunner.hasTable('inventory_movements');
    if (!hasMovements) {
      await queryRunner.createTable(
        new Table({
          name: 'inventory_movements',
          columns: [
            { name: 'id', type: 'varchar', length: '36', isPrimary: true },
            {
              name: 'product_id',
              type: 'varchar',
              length: '36',
              isNullable: false,
            },
            {
              name: 'supplier_id',
              type: 'varchar',
              length: '36',
              isNullable: true,
            },
            {
              name: 'type',
              type: 'enum',
              enum: ['ENTRADA', 'SALIDA'],
              isNullable: false,
            },
            { name: 'quantity', type: 'int', isNullable: false },
            { name: 'resulting_stock', type: 'int', isNullable: false },
            {
              name: 'reason',
              type: 'varchar',
              length: '255',
              isNullable: false,
            },
            {
              name: 'batch_number',
              type: 'varchar',
              length: '100',
              isNullable: true,
            },
            {
              name: 'registered_by_id',
              type: 'varchar',
              length: '36',
              isNullable: true,
            },
            {
              name: 'created_at',
              type: 'datetime',
              precision: 6,
              default: 'CURRENT_TIMESTAMP(6)',
            },
          ],
        }),
        true,
      );

      await queryRunner.createIndex(
        'inventory_movements',
        new TableIndex({
          name: 'idx_inventory_movements_product_id',
          columnNames: ['product_id'],
        }),
      );
      await queryRunner.createIndex(
        'inventory_movements',
        new TableIndex({
          name: 'idx_inventory_movements_type',
          columnNames: ['type'],
        }),
      );
      await queryRunner.createIndex(
        'inventory_movements',
        new TableIndex({
          name: 'idx_inventory_movements_created_at',
          columnNames: ['created_at'],
        }),
      );

      if (await queryRunner.hasTable('products')) {
        await queryRunner.createForeignKey(
          'inventory_movements',
          new TableForeignKey({
            name: 'fk_inventory_movements_product',
            columnNames: ['product_id'],
            referencedTableName: 'products',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
          }),
        );
      }

      await queryRunner.createForeignKey(
        'inventory_movements',
        new TableForeignKey({
          name: 'fk_inventory_movements_supplier',
          columnNames: ['supplier_id'],
          referencedTableName: 'suppliers',
          referencedColumnNames: ['id'],
          onDelete: 'SET NULL',
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('inventory_movements')) {
      await queryRunner.dropTable('inventory_movements', true);
    }
    if (await queryRunner.hasTable('suppliers')) {
      await queryRunner.dropTable('suppliers', true);
    }
  }
}
