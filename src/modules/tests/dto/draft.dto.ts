import { Type } from 'class-transformer';
import {
  IsString,
  MaxLength,
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
  IsInt,
  Min,
  Max,
  IsIn,
  ValidateNested,
  IsDefined,
  IsObject,
} from 'class-validator';

class ItemDto {
  @IsString() @IsIn(['choice', 'tfng']) kind: 'choice' | 'tfng';
  @IsString() @MaxLength(600) prompt: string;
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  choices: string[];
  @IsInt() @Min(-1) @Max(5) correct: number;
  @IsString() @MaxLength(1500) explanation: string;
  @IsString() @MaxLength(1500) evidence: string;
}
export class DraftDto {
  @IsString() @MaxLength(120) title: string;
  @IsString() @MaxLength(5000) lesson: string;
  @IsString() @MaxLength(12000) passage: string;
  @IsArray()
  @ArrayMaxSize(40)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  questions: ItemDto[];
}
export class VersionDto {
  @IsInt() @Min(1) @Max(2147483646) version: number;
}
export class UpdateDto extends VersionDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DraftDto)
  draft: DraftDto;
}
