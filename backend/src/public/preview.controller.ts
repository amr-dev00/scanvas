import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { validatePageData } from '../pages/page-data';
import { validateTheme } from '../pages/theme';
import { PlansService } from '../plans/plans.service';
import { isPlainObject } from '../shared/content/checker';
import { User } from '../users/user.entity';
import { PreviewDto } from './dto/preview.dto';
import { PublicPagesService } from './public-pages.service';
import { renderHostedPage } from './templates/hosted-pages';

/** The editor's live preview: the real hosted-page template, for data that may be half typed. */
@Controller('pages')
export class PreviewController {
  constructor(private readonly pages: PublicPagesService, private readonly plans: PlansService) {}

  // Typing sends many requests: keep them out of the hourly per-IP bucket shared with the rest of the API.
  @SkipThrottle({ ip: true })
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @HttpCode(200)
  @Post('preview')
  preview(@CurrentUser() user: User, @Body() dto: PreviewDto) {
    const html = renderHostedPage({
      type: dto.type,
      slug: 'preview',
      // Fields that fail the rules are simply absent; the renderers escape and re-check the rest.
      data: validatePageData(dto.type, isPlainObject(dto.data) ? dto.data : {}).value,
      theme: validateTheme(dto.theme).value,
      locale: dto.locale,
      brand: !(dto.hideFooter && this.plans.canHideFooter(user)),
      baseUrl: this.pages.baseUrl,
    });
    // With the iframe's empty sandbox, a new-window target makes every link inert.
    return { html: html.replace('<head>', '<head>\n<base target="_blank">') };
  }
}
