import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';

export type TransactionWork<T> = (entityManager: EntityManager) => Promise<T>;

@Injectable()
export class TransactionRunnerService {
  public constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  public run<T>(work: TransactionWork<T>): Promise<T> {
    return this.dataSource.transaction((entityManager) => work(entityManager));
  }
}
