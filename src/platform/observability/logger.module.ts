import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { WinstonModule } from 'nest-winston';

import { createWinstonOptions } from './winston.config';

@Global()
@Module({
  imports: [
    WinstonModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        createWinstonOptions(
          configService.get<string>('app.logLevel') ?? 'info',
          configService.get<boolean>('app.logPretty') ?? false,
        ),
    }),
  ],
  exports: [WinstonModule],
})
export class LoggerModule {}
