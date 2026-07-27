import { SectionHeader } from "@/components/ui-custom/SectionHeader";
import { ShieldQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export function MitreAttackOverview() {
  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[400px]">
      <SectionHeader title="MITRE ATT&CK Mapping" />
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-muted-foreground p-8 text-center mt-4 border border-dashed border-border/50 rounded-lg bg-muted/10">
        <ShieldQuestion className="h-12 w-12 mb-4 opacity-20" />
        <h3 className="text-lg font-medium text-foreground mb-2">No ATT&CK Data Available</h3>
        <p className="text-sm max-w-sm mb-6">
          The current backend environment does not provide MITRE ATT&CK mappings for the ingested security events or detection rules.
        </p>
        <Button variant="outline" disabled className="bg-background/50">
          Configure Mappings
        </Button>
      </div>
    </div>
  );
}
