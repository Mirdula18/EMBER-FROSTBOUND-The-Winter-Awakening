import { Snowflake } from 'lucide-react';
import { Badge } from './Badge';
import { Card } from './Card';
import { IconTile } from './IconTile';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  comingSoon?: boolean;
}

export function PlaceholderPage({ title, description, comingSoon = true }: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-5 rise-in">
      <header className="text-center">
        <p className="eyebrow">Winter world</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          <h1 className="page-title">{title}</h1>
          {comingSoon && <Badge tone="locked">Preview</Badge>}
        </div>
        <p className="mx-auto mt-3 max-w-xl text-frost-100/65">{description}</p>
      </header>
      <Card className="text-center">
        <div className="flex flex-col items-center gap-5 py-6">
          <IconTile icon={Snowflake} tone="aurora" size="lg" />
          <div>
            <p className="font-display text-xl font-semibold text-snow">The snow is still settling</p>
            <p className="mt-2 text-sm text-frost-100/60">
              Foundation scaffold only — this adventure arrives in a later chapter.
            </p>
          </div>
          <div className="soft-divider w-full max-w-sm" />
          <p className="text-xs text-frost-100/45">
            Keep logging real-world movement to help the world wake up.
          </p>
        </div>
      </Card>
    </div>
  );
}
