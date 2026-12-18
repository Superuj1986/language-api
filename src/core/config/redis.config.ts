import { ConfigType, registerAs } from '@nestjs/config';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
import { CONFIG_KEYS } from '@/common/constants';
import { validateConfig } from '@/common/utils';

class RedisEnvValidator {
    @IsNotEmpty()
    @IsString()
    REDIS_HOST!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    REDIS_PORT!: number;

    @IsOptional()
    @IsString()
    REDIS_PASSWORD!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    REDIS_DB?: number

    @IsOptional()
    @IsString()
    REDIS_KEY_PREFIX?: string

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    REDIS_DEFAULT_TTL_MS?: number
}

export const redisConfig = registerAs(CONFIG_KEYS.REDIS, () => {
    const env = validateConfig(process.env, RedisEnvValidator);
    return {
        host: env.REDIS_HOST,
        port: env.REDIS_PORT ?? 6379,
        password: env.REDIS_PASSWORD,
        db: env.REDIS_DB ?? 0,
        keyPrefix: env.REDIS_KEY_PREFIX ?? 'opos:',
        defaultTtlMs: env.REDIS_DEFAULT_TTL_MS ?? 10 * 60 * 1000
    }
});

export type TRedisConfig = ConfigType<typeof redisConfig>

class RedisQueueEnvValidator {
    @IsNotEmpty()
    @IsString()
    REDIS_QUEUE_HOST!: string

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    REDIS_QUEUE_PORT?: number

    @IsOptional()
    @IsString()
    REDIS_QUEUE_PASSWORD?: string

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    REDIS_QUEUE_DB?: number

    @IsOptional()
    @IsString()
    REDIS_QUEUE_KEY_PREFIX?: string

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    REDIS_QUEUE_DEFAULT_TTL_MS?: number
}

export const redisQueueConfig = registerAs(CONFIG_KEYS.REDIS_QUEUE, () => {
  const env = validateConfig(process.env, RedisQueueEnvValidator)

  return {
    host: env.REDIS_QUEUE_HOST,
    port: env.REDIS_QUEUE_PORT ?? 6379,
    password: env.REDIS_QUEUE_PASSWORD,
    db: env.REDIS_QUEUE_DB ?? 0,
    keyPrefix: env.REDIS_QUEUE_KEY_PREFIX ?? 'opos-ie:',
    defaultTtlMs: env.REDIS_QUEUE_DEFAULT_TTL_MS ?? 10 * 60 * 1000
  }
})

export type TRedisQueueConfig = ConfigType<typeof redisQueueConfig>