function PageHeader({ title, description, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-bold leading-tight text-ink sm:text-[40px] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-2 text-ink-secondary">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export default PageHeader;
