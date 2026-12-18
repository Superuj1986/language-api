import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

export const validateConfig = <T extends object>(conf: Record<string, unknown>, cls: ClassConstructor<T>)=> {
    const validated = plainToInstance(cls, conf, { enableImplicitConversion: true})

    const errors = validateSync(validated, { skipMissingProperties: true})

    if ( errors.length ){
        const formatted = errors
            .map((err) => ({ property: err.property, constraints: err.constraints}))
            .sort((a,b) => a.property.localeCompare(b.property))
        throw new Error('\nInvalid environment configuration:\n' + JSON.stringify(formatted, null, 2))
    }
    return validated
}