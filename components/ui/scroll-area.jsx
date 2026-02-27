import * as React from "react";

const ScrollArea = React.forwardRef(({ className = "", children, ...props }, ref) => (
  <div
    ref={ref}
    className={`overflow-auto ${className}`}
    {...props}
  >
    {children}
  </div>
));
ScrollArea.displayName = "ScrollArea";
export { ScrollArea };
