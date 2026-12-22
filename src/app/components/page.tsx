import { notFound } from "next/navigation";
import { ControlPreview } from "./control-preview";

export default function ComponentGallery() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ControlPreview />;
}
