import { AssessmentPaymentShowcase } from './AssessmentPaymentShowcase';
import { AudienceSection } from './AudienceSection';
import { FeaturesSection } from './FeaturesSection';
import { FinalCtaSection } from './FinalCtaSection';
import { ProcessSection } from './ProcessSection';
import { ScrollStorySection } from './ScrollStorySection';
import { StatisticsSection } from './StatisticsSection';
import { TransformationSection } from './TransformationSection';
import { VisionSection } from './VisionSection';

export function LandingBelowFold() {
  return (
    <div className="landing-progressive-content">
      <ScrollStorySection />
      <VisionSection />
      <StatisticsSection />
      <FeaturesSection />
      <AssessmentPaymentShowcase />
      <ProcessSection />
      <TransformationSection />
      <AudienceSection />
      <FinalCtaSection />
    </div>
  );
}
