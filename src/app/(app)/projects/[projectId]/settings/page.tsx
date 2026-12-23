"use client";

import { useProject } from "@/components/project-context";
import { BuildSettingsForm } from "@/components/settings-build-form";
import { ProjectInfo } from "@/components/settings-info";

export default function SettingsPage() {
  const { project, reload } = useProject();
  return (
    <>
      <section>
        <h2>Build settings</h2>
        <p className="muted st-intro">Changes apply to builds started after you save.</p>
        <BuildSettingsForm key={project.id} project={project} reload={reload} />
      </section>
      <section className="section">
        <h2>Project</h2>
        <ProjectInfo project={project} />
      </section>
    </>
  );
}
