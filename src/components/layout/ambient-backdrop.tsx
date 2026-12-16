export function AmbientBackdrop() {
  return (
    <div
      data-ambient-backdrop
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
    >
      <div className="float-orb absolute -left-40 -top-40 h-[26rem] w-[26rem] rounded-full bg-indigo-500/[0.07] blur-3xl dark:bg-indigo-500/[0.10]" />
      <div
        className="float-orb absolute -bottom-40 -right-32 h-[24rem] w-[24rem] rounded-full bg-violet-500/[0.06] blur-3xl dark:bg-violet-500/[0.08]"
        style={{ animationDelay: "-9s" }}
      />
    </div>
  );
}
