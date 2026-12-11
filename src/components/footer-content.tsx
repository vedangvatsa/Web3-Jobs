import { Instagram, Linkedin, Mail, Send, Youtube } from 'lucide-react';
import { XBrandIcon } from '@/components/x-brand-icon';
import Link from 'next/link';

export function FooterContent() {
  const resourceLinks = [
  { href:"/nomads", label:"Digital Nomad Cities" },
  { href:"/interview-questions", label:"Interview Questions" },
  { href:"/web3-career-quiz", label:"Archetype Assessment" },
  { href:"/salary-calculator", label:"Salary Calculator" },
  { href:"/invoice-generator", label:"Invoice Generator" },
  { href:"/resume-builder", label:"Resume Builder" },
   ];
  const popularArticles = [
   { href: '/how-to-start-a-web3-career', label: 'How to Start a Career in Web3' },
   { href: '/how-to-become-a-solidity-developer', label: 'How to Become a Solidity Developer' },
   { href: '/web3-salary-negotiation', label: 'How to Negotiate Your Web3 Salary' },
   { href: '/resume-writing-tips-that-get-interviews', label: 'Resume Writing Tips That Get Interviews' },
   { href: '/remote-work-in-web3', label: 'Remote Work in Web3' },
  ];

 return (
  <footer className="w-full border-t bg-transparent">
    <div className="site-container py-12">
     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
     <div className="lg:col-span-1">
      <h3 className="text-xl font-bold tracking-tight text-foreground">
       Hashtag Web3
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
       The best place for top talent to discover exclusive opportunities at leading Web3 companies.
      </p>
       <div className="flex flex-wrap gap-5 mt-4">
       <a href="https://linkedin.com/company/hashtagweb3" target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Follow us on LinkedIn">
        <Linkedin size={20} />
        <span className="sr-only">LinkedIn</span>
       </a>
       <a href="https://x.com/hashtag_web3" target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Follow us on X">
        <XBrandIcon size={20} />
        <span className="sr-only">X (formerly Twitter)</span>
       </a>
       <a href="https://t.me/hashtagweb3" target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Join us on Telegram">
        <Send size={20} />
        <span className="sr-only">Telegram</span>
       </a>
       <a href="https://instagram.com/hashtagweb3" target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Follow us on Instagram">
        <Instagram size={20} />
        <span className="sr-only">Instagram</span>
       </a>
       <a href="https://www.youtube.com/channel/UCr5WlEpTviHnnK856wG0EIg" target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Subscribe on YouTube">
        <Youtube size={20} />
        <span className="sr-only">YouTube</span>
       </a>
        <a href="mailto:hi@hashtagweb3.com" className="text-muted-foreground transition-colors hover:text-foreground" aria-label="Email us">
        <Mail size={20} />
        <span className="sr-only">Email</span>
       </a>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
       <span className="font-medium text-foreground">RSS Feeds:</span>
       <a href="/jobs/feed.xml" className="hover:text-primary transition-colors">Jobs</a>
       <span aria-hidden="true">·</span>
       <a href="/jobs/feed.json" className="hover:text-primary transition-colors">Jobs JSON</a>
       <span aria-hidden="true">·</span>
       <a href="/events/feed.xml" className="hover:text-primary transition-colors">Events</a>
       <span aria-hidden="true">·</span>
       <a href="/news/feed.xml" className="hover:text-primary transition-colors">News</a>
      </div>
     </div>
     
     <div className="lg:col-span-1">
      <h4 className="font-semibold text-foreground mb-3">Resources</h4>
      <ul className="space-y-2">
       {resourceLinks.map(link => (
        <li key={link.label}>
         <Link href={link.href} prefetch={false} className="text-sm text-muted-foreground hover:text-primary transition-colors">
          {link.label}
         </Link>
        </li>
       ))}
      </ul>
     </div>

     <div className="lg:col-span-1">
        <h4 className="font-semibold text-foreground mb-3">Career Guides</h4>
        <ul className="space-y-2">
        {popularArticles.map(article => (
         <li key={article.href}>
           <Link href={article.href} prefetch={false} className="text-sm text-muted-foreground hover:text-primary transition-colors">
           {article.label}
         </Link>
        </li>
       ))}
          <li>
           <Link href="/blog" prefetch={false} className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
             View all &rarr;
           </Link>
          </li>
       </ul>
      </div>

      </div>

      <div
        className="mt-10 rounded-md border border-border/50 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground leading-snug"
        role="note"
        aria-label="Security and trademark notice"
      >
        <p className="m-0">
          Hashtag Web3 will never ask for private keys, seed phrases, passwords, or direct transfers of funds. Official communications occur only through verified channels. Please stay vigilant against impersonation attempts on third-party messaging services. All third-party trademarks, company names, product names, and logos displayed on this site are the property of their respective owners. Their use does not imply any affiliation, sponsorship, or endorsement by or of Hashtag Web3.
        </p>
      </div>
   </div>
  </footer>
 );
}
