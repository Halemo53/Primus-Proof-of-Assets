import { HeroSection } from '@/components/HeroSection';
import { ProblemSolutionSection } from '@/components/ProblemSolutionSection';
import { ProofStudio } from '@/components/ProofStudio';

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <ProofStudio />
      <ProblemSolutionSection />
    </div>
  );
}
