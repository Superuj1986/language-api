import { IsInt, IsUUID, Min, Max } from 'class-validator';
export class StartDto {
  @IsUUID() testId: string;
}
export class SubmitDto {
  @IsInt() @Min(0) @Max(2147483646) version: number;
}
export class AnswerDto extends SubmitDto {
  @IsUUID() questionId: string;
  @IsInt() @Min(0) @Max(5) choice: number;
}
