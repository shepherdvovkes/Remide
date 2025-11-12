import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';

export enum ResponseStatus {
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  PENDING = 'pending',
}

export class RespondDto {
  @IsString()
  @IsNotEmpty()
  transactionReferenceId: string;

  @IsEnum(ResponseStatus)
  responseStatus: ResponseStatus;

  @IsString()
  @IsNotEmpty()
  encryptedData: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  respondingVasp?: string;
}

