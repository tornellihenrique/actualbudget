import type { ComponentPropsWithoutRef } from 'react';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { css, cx } from '@emotion/css';

const tableClassName = css({
  ...styles.smallText,
  width: '100%',
  borderCollapse: 'collapse',
  '& th, & td': {
    padding: spacing.sm,
    textAlign: 'right',
    fontWeight: 'inherit',
    whiteSpace: 'nowrap',
  },
  // The first column names the row, so it stays in sight while scrolling.
  '& th:first-child': {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    paddingLeft: 0,
    textAlign: 'left',
    backgroundColor: theme.tableBackground,
    backgroundClip: 'padding-box',
  },
  '& thead': { color: theme.tableHeaderText },
  '& tbody th, & tbody td, & tfoot th, & tfoot td': {
    borderTop: `1px solid ${theme.tableBorder}`,
  },
  '& tbody tr[aria-current], & tfoot': { fontWeight: 600 },
});

/** A plain table of figures, scrolling sideways when it doesn't fit. */
export function DataTable({
  className,
  ...props
}: ComponentPropsWithoutRef<'table'>) {
  return (
    <View style={{ overflowX: 'auto' }}>
      <table className={cx(tableClassName, className)} {...props} />
    </View>
  );
}
