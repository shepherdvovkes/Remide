/**
 * Simplified IVMS-101 (InterVASP Messaging Standard) Data Structures
 * Based on Travel Rule requirements for virtual asset transfers
 */

export interface IVMSOriginator {
  name: string;
  address: IVMSAddress;
  country: string;
  accountNumber: string;
  nationalIdentification?: string;
  customerIdentification?: string;
}

export interface IVMSBeneficiary {
  name: string;
  address: IVMSAddress;
  country: string;
  accountNumber: string;
  nationalIdentification?: string;
  customerIdentification?: string;
}

export interface IVMSAddress {
  addressLine: string[];
  city: string;
  country: string;
  postalCode?: string;
}

export interface IVMSTransaction {
  amount: number;
  currency: string;
  timestamp: Date;
  purpose?: string;
  transactionType?: string;
}

export interface IVMSData {
  originator: IVMSOriginator;
  beneficiary: IVMSBeneficiary;
  transaction: IVMSTransaction;
  originatorVasp: string;
  beneficiaryVasp: string;
}

export interface EncryptedIVMSData {
  encryptedData: string;
  encryptionKeyId: string;
  algorithm: string;
  timestamp: Date;
}

