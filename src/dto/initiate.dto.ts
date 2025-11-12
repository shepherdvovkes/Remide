import {
  IsString,
  IsNumber,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  ValidateNested,
  IsArray,
  Min,
  Length,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AddressDto {
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  addressLine: string[];

  @IsString()
  @IsNotEmpty()
  city: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  country: string;

  @IsOptional()
  @IsString()
  postalCode?: string;
}

export class OriginatorDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;

  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  country: string;

  @IsString()
  @IsNotEmpty()
  accountNumber: string;

  @IsOptional()
  @IsString()
  nationalIdentification?: string;

  @IsOptional()
  @IsString()
  customerIdentification?: string;
}

export class BeneficiaryDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;

  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  country: string;

  @IsString()
  @IsNotEmpty()
  accountNumber: string;

  @IsOptional()
  @IsString()
  nationalIdentification?: string;

  @IsOptional()
  @IsString()
  customerIdentification?: string;
}

export class TransactionDto {
  @IsNumber()
  @Min(0)
  amount: number;

  @IsString()
  @IsNotEmpty()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter uppercase code' })
  currency: string;

  @IsDateString()
  timestamp: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsOptional()
  @IsString()
  transactionType?: string;
}

export class InitiateDto {
  @ValidateNested()
  @Type(() => OriginatorDto)
  originator: OriginatorDto;

  @ValidateNested()
  @Type(() => BeneficiaryDto)
  beneficiary: BeneficiaryDto;

  @ValidateNested()
  @Type(() => TransactionDto)
  transaction: TransactionDto;

  @IsString()
  @IsNotEmpty()
  originatorVasp: string;

  @IsString()
  @IsNotEmpty()
  beneficiaryVasp: string;
}

