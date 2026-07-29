/**
 * A framework-neutral transaction handle.
 *
 * Infrastructure adapters may pass a TypeORM EntityManager without coupling
 * the shared contracts package to TypeORM.
 */
export type Tx = object | undefined;
