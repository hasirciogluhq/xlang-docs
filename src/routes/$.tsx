import { createFileRoute } from "@tanstack/react-router";
import { DocPage, headOf, loadPlace } from "../components/doc-page";

export const Route = createFileRoute("/$")({
  loader: ({ params }) => loadPlace(params._splat ?? ""),
  head: ({ loaderData }) => headOf(loaderData),
  component: () => <DocPage url={Route.useLoaderData()} />,
});
