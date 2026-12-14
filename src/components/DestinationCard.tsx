import { Bookmark } from 'lucide-react';
import { DestinationImage } from './DestinationImage';
import { formatInr } from '../lib/validation';
import type { Destination } from '../lib/types';

interface DestinationCardProps {
  destination: Destination;
  isFavorite: boolean;
  onToggleFavorite: (destinationId: number) => void;
  onOpen: (slug: string) => void;
  onPlan: (destinationId: number) => void;
}

export function DestinationCard({
  destination,
  isFavorite,
  onToggleFavorite,
  onOpen,
  onPlan,
}: DestinationCardProps) {
  return (
    <article className="group bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl overflow-hidden card-lift flex flex-col shadow-xs">
      <div className="relative aspect-[4/3] bg-[#F1ECE1] overflow-hidden">
        <a
          href={`/destinations/${destination.slug}`}
          onClick={(e) => {
            e.preventDefault();
            onOpen(destination.slug);
          }}
          className="block w-full h-full focus-visible:outline-2 focus-visible:outline-[#D6B779]"
        >
          <DestinationImage
            src={destination.image_url}
            alt={`${destination.name}, ${destination.state}`}
            title={destination.name}
            category={destination.category}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </a>
        <button
          type="button"
          onClick={() => onToggleFavorite(destination.id)}
          aria-label={
            isFavorite
              ? `Remove ${destination.name} from saved destinations`
              : `Save ${destination.name} to favourites`
          }
          className={`absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-[#D6B779] ${
            isFavorite
              ? 'bg-[#07111F] text-[#D6B779]'
              : 'bg-white/95 text-[#07111F] hover:bg-[#07111F] hover:text-[#D6B779]'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        {/* Zero-Pill Metadata */}
        <p className="text-xs text-[#64748B] font-medium truncate">
          {destination.category} <span aria-hidden="true">&middot;</span> {destination.state}{' '}
          {destination.territory_type === 'Union Territory' ? '(UT)' : ''}{' '}
          <span aria-hidden="true">&middot;</span>{' '}
          <span className="tabular-nums">Est. {formatInr(destination.estimated_daily_budget)}/day</span>
        </p>

        <h3 className="font-display text-xl font-semibold text-[#07111F] mt-1.5 leading-snug">
          <a
            href={`/destinations/${destination.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onOpen(destination.slug);
            }}
            className="hover:text-[#10263A] transition-colors"
          >
            {destination.name}
          </a>
        </h3>

        <p className="text-sm text-slate-600 mt-2 line-clamp-2 leading-relaxed flex-1">
          {destination.description}
        </p>

        <div className="mt-4 pt-3.5 border-t border-[#EFECE4] flex items-center justify-between gap-3">
          <span className="text-xs text-[#64748B] tabular-nums">
            Suggested: {destination.suggested_duration_days} days
          </span>
          <div className="flex items-center gap-3">
            <a
              href={`/destinations/${destination.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onOpen(destination.slug);
              }}
              className="text-xs font-semibold text-[#10263A] hover:text-[#07111F] whitespace-nowrap"
            >
              Explore
            </a>
            <button
              type="button"
              onClick={() => onPlan(destination.id)}
              className="px-3 py-1.5 text-xs font-semibold text-[#07111F] bg-[#F8F5EF] border border-[#D6B779]/60 hover:bg-[#D6B779]/25 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              Plan Journey
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
