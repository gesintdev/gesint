import {AdmissionFlow} from "@/components/home/AdmissionFlow";
import {Assistant} from "@/components/home/Assistant";
import {Audiences} from "@/components/home/Audiences";
import {ContactCta} from "@/components/home/ContactCta";
import {ContextStrip} from "@/components/home/ContextStrip";
import {Faq} from "@/components/home/Faq";
import {Features} from "@/components/home/Features";
import {Hero} from "@/components/home/Hero";
import {HowItWorks} from "@/components/home/HowItWorks";
import {OperationVisibility} from "@/components/home/OperationVisibility";
import {Security} from "@/components/home/Security";
import {SolutionStory} from "@/components/home/SolutionStory";
import {GDustBackground} from "@/components/GDustBackground";

export default function Home() {
    return (
        <>
            {/* Granulado só na página inicial: o G no topo e os símbolos dos produtos nas soluções. */}
            <GDustBackground/>
            <Hero/>
            <ContextStrip/>
            <SolutionStory/>
            <OperationVisibility/>
            <AdmissionFlow/>
            <Features/>
            <Security/>
            <Assistant/>
            <Audiences/>
            <HowItWorks/>
            <Faq/>
            <ContactCta/>
        </>
    );
}
