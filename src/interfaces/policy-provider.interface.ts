/**
 * Policy Provider Interface
 * Abstracts the source of policy rules (sanctions, thresholds, etc.)
 * Allows for different implementations (hardcoded, API, database, etc.)
 */
export interface IPolicyProvider {
  /**
   * Returns list of sanctioned country codes (ISO 3166-1 alpha-2)
   */
  getSanctionedCountries(): Promise<string[]>;

  /**
   * Returns the high-risk transaction threshold in USD
   */
  getHighRiskThreshold(): Promise<number>;

  /**
   * Returns the reporting threshold in USD
   */
  getReportingThreshold(): Promise<number>;

  /**
   * Checks if a specific country is sanctioned
   */
  isCountrySanctioned(countryCode: string): Promise<boolean>;
}

/**
 * Policy configuration for default implementation
 */
export interface PolicyConfig {
  sanctionedCountries: string[];
  highRiskAmount: number;
  reportingThreshold: number;
}

