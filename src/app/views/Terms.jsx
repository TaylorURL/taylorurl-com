import LegalPage from '@components/LegalPage'
import Seo from '@components/Seo'
import { SUPPORT_EMAIL } from '@constants/navigation'

const SECTIONS = [
  {
    title: 'Acceptance of Terms',
    content: `By accessing and using the TaylorURL LLC website and services, you accept and agree to be bound by the terms and provisions of this agreement. If you do not agree to abide by these terms, please do not use my services.`,
  },
  {
    title: 'Services Description',
    content: `TaylorURL LLC provides custom website design, online booking and customer tools, website redesigns, and ongoing website care for local businesses, all performed by Trenton Taylor. The specific scope, deliverables, timeline, and terms for each project will be outlined in a separate project agreement or statement of work.`,
  },
  {
    title: 'Client Responsibilities',
    content: `Clients are responsible for providing timely feedback, necessary content and assets, accurate information for their projects, and payment according to agreed-upon terms. Delays in providing required materials may result in project timeline adjustments.`,
  },
  {
    title: 'Payment Terms',
    content: `Payment terms, including any one-time project fees, the recurring monthly fee, and pass-through charges for external services such as domains, API integrations, or advertising, are outlined in each individual project agreement. For a site bought through the checkout on this website, the figures shown at checkout are those terms: the build is charged once, and the monthly fee is charged to the same card on the same day each month until it is cancelled. The recurring monthly fee covers the hosting, maintenance, monitoring, and ongoing work that keep a site published. It is a condition of the site remaining online rather than an optional addition, and it continues for as long as the site is published. Late payments may incur additional fees as specified in that agreement.`,
  },
  {
    title: 'Intellectual Property',
    content: `TaylorURL LLC retains ownership of the source code behind each site and of the platform it is built and served on. Clients own the material they supply, including their text, images, logo, and brand marks, along with their domain name. A client may transfer their domain name to another registrar or provider at any time, and may take copies of the content they supplied. The site itself, together with the code and the hosting that keep it published, remains with TaylorURL LLC and is provided under the recurring monthly fee. Each project agreement sets out the terms for that project. I may display completed work in my portfolio unless otherwise agreed.`,
  },
  {
    title: 'Confidentiality',
    content: `Both parties agree to keep confidential any proprietary information shared during the course of the project. This includes business strategies, technical specifications, and any information marked as confidential.`,
  },
  {
    title: 'Limitation of Liability',
    content: `TaylorURL LLC shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of my services. Total liability shall not exceed the amount paid for the specific service giving rise to the claim.`,
  },
  {
    title: 'Warranty Disclaimer',
    content: `Services are provided "as is" without warranties of any kind, either express or implied. I do not guarantee that my services will be uninterrupted, error-free, or meet your specific requirements beyond what is outlined in the project agreement.`,
  },
  {
    title: 'Termination',
    content: `Either party may terminate services with written notice. Upon termination, the client is responsible for payment for all work completed up to the termination date, and any deposits or advance payments may be non-refundable depending on work already performed. Because the recurring monthly fee is what keeps a site hosted and maintained, the site is taken offline when that fee ends. The client keeps their domain name and may transfer it out, and keeps the content they supplied. The source code and the platform remain with TaylorURL LLC.`,
  },
  {
    title: 'Modifications to Terms',
    content: `I reserve the right to modify these terms at any time. Changes will be effective immediately upon posting to this website. Your continued use of my services after changes constitutes acceptance of the modified terms.`,
  },
  {
    title: 'Governing Law',
    content: `These terms shall be governed by and construed in accordance with the laws of the State of Texas, without regard to its conflict of law provisions. Any disputes shall be resolved in the courts of Harris County, Texas.`,
  },
]

export default function Terms() {
  return (
    <>
      <Seo
        title="Terms of Service"
        description="The terms and conditions for working with TaylorURL LLC on a website: what the build covers, what hosting and ongoing care include, and how billing runs."
        path="/terms"
      />
      <LegalPage
        title="Terms of Service"
        description="Please read these terms carefully before using my services."
        eyebrow="Terms"
        effectiveDate="Effective · August 31, 2026"
        sections={SECTIONS}
        footer={{
          heading: 'Contact',
          body: (
            <>
              For questions about these Terms of Service, contact me at{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-accent underline transition-colors duration-200 hover:text-[color:var(--accent-hi)]"
              >
                {SUPPORT_EMAIL}
              </a>
            </>
          ),
        }}
      />
    </>
  )
}
