import { Controller, Post, Get, Body, Param, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { TravelRuleService } from '../services/travel-rule.service';
import { InitiateDto } from '../dto/initiate.dto';
import { RespondDto } from '../dto/respond.dto';

@Controller('travel-rule')
export class TravelRuleController {
  private readonly logger = new Logger(TravelRuleController.name);

  constructor(private readonly travelRuleService: TravelRuleService) {}

  /**
   * POST /travel-rule/initiate
   * Initiates a new Travel Rule data exchange
   */
  @Post('initiate')
  @HttpCode(HttpStatus.CREATED)
  async initiate(@Body() initiateDto: InitiateDto) {
    this.logger.log('Received Travel Rule initiation request');
    this.logger.debug(`Request details: ${JSON.stringify(initiateDto, null, 2)}`);

    const result = await this.travelRuleService.initiate(initiateDto);

    this.logger.log(`Transaction initiated: ${result.transactionReferenceId}`);
    return result;
  }

  /**
   * POST /travel-rule/respond
   * Responds to a Travel Rule data exchange
   */
  @Post('respond')
  @HttpCode(HttpStatus.OK)
  async respond(@Body() respondDto: RespondDto) {
    this.logger.log('Received Travel Rule response request');
    this.logger.debug(
      `Response for transaction: ${respondDto.transactionReferenceId}, Status: ${respondDto.responseStatus}`,
    );

    const result = await this.travelRuleService.respond(respondDto);

    this.logger.log(`Response processed for: ${result.transactionReferenceId}`);
    return result;
  }

  /**
   * GET /travel-rule/transaction/:referenceId
   * Gets transaction details by reference ID
   */
  @Get('transaction/:referenceId')
  async getTransaction(@Param('referenceId') referenceId: string) {
    this.logger.log(`Fetching transaction: ${referenceId}`);

    const result = await this.travelRuleService.getTransaction(referenceId);

    return result;
  }
}

