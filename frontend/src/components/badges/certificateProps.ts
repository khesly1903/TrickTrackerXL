import type { CertificateData } from '../../api/types';
import type { CertificateSheetProps } from './CertificateSheet';
import { DEFAULT_CERTIFICATE_TEXT, awardContext, awardTemplateValues, fillTemplate } from './badgeUtils';

/** Sheet props for an awarded certificate (shared by the print dialog and previews). */
export const awardCertificateProps = (
  data: CertificateData,
  formatDate: (value: Date | string, opts?: { includeYear?: boolean }) => string,
): CertificateSheetProps => {
  const award = data.award;
  const def = award.definition;
  const date = formatDate(award.awardedAt, { includeYear: true });
  return {
    academyName: data.academy?.name,
    academySince: data.academy?.createdAt,
    logoUrl: data.academy?.logoUrl,
    logoDarkUrl: data.academy?.logoDarkUrl,
    title: def.name,
    recipientName: data.recipientName,
    body: fillTemplate(
      def.certificateText || DEFAULT_CERTIFICATE_TEXT,
      awardTemplateValues(award, { student: data.recipientName, date }),
    ),
    context: [award.className && award.stageId ? award.className : null, awardContext(award)].filter(Boolean).join(' · '),
    date,
    // The colour frozen when it was awarded wins over the badge's current one.
    color: award.color ?? def.color ?? '#C9A84C',
    colorLabel: award.color ? award.colorLabel : def.colorLabel,
    signerName: def.signerName,
    signerTitle: def.signerTitle,
    signer2Name: def.signer2Name,
    signer2Title: def.signer2Title,
    shine: !!def.shine,
    seal: !!def.showSeal,
    sealColor: def.sealColor,
    sealRibbon: def.sealRibbon,
    sealImage: def.sealImage,
    cornerStyle: def.cornerStyle,
    cornerSize: def.cornerSize,
    cornerBandColor: def.cornerBandColor,
    layout: def,
    medal: { icon: def.icon, kind: def.kind, shape: def.shape, imageData: def.imageData, logo: def.medalLogo },
  };
};
