import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../config/agencyConfig';

interface WhatsAppFloatProps {
  whatsappNumber?: string;
}

export function WhatsAppFloat({ whatsappNumber }: WhatsAppFloatProps) {
  return (
    <a
      href={buildWhatsAppUrl(undefined, whatsappNumber)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with ANKIT WEB STUDIO on WhatsApp"
      title="Chat on WhatsApp (+91 8440895870)"
      className="fixed bottom-5 right-5 z-30 w-12 h-12 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-lg shadow-black/50 border border-white/15 flex items-center justify-center transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <MessageCircle className="w-6 h-6" />
    </a>
  );
}
