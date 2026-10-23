import { RiverLive } from "../components/river-live";
import { PAGE_TITLE } from "../lib/constants";

export default function HomePage() {
  return (
    <>
      <h1 className="river-title">{PAGE_TITLE}</h1>
      <RiverLive />
    </>
  );
}
