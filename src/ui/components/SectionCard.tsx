import { Card, Heading } from '@chakra-ui/react';
import type { ReactNode } from 'react';

export interface SectionCardProps {
  heading?: string;
  children: ReactNode;
}

/** The surface card used by every screen: #17191C, 16px radius, 16px padding. */
export function SectionCard({ heading, children }: SectionCardProps) {
  return (
    <Card.Root as="section" bg="bg.panel" borderRadius="2xl" borderWidth="0">
      <Card.Body p="4" gap="3">
        {heading ? (
          <Heading as="h2" fontSize="15px" fontWeight="semibold" color="fg.muted">
            {heading}
          </Heading>
        ) : null}
        {children}
      </Card.Body>
    </Card.Root>
  );
}
