import * as React from "react";

import { cn } from "@/lib/utils";

const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("label-text text-sm font-medium text-base-content/70", className)}
      {...props}
    />
  )
);
Label.displayName = "Label";

export { Label };
