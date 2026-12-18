import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
export class EmailDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
export class CredentialsDto extends EmailDto {
  @IsString() @Length(12, 128) password!: string;
}
export class SignupDto extends CredentialsDto {
  @IsString() @Length(2, 60) @Matches(/\S/) username!: string;
}
export class ResetDto {
  @Matches(/^[a-f0-9]{64}$/) token!: string;
  @IsString() @Length(12, 128) password!: string;
}
