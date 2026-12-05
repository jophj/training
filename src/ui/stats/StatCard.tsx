import { Card, Heading, HStack, Text } from '@chakra-ui/react';
import { type ReactNode, useId } from 'react';

export interface StatCardHeaderProps {
  id: string;
  title: string;
  caption?: string;
}

/** Card title (wraps) with its caption on the right (one line, end aligned). */
export function StatCardHeader({ id, title, caption }: StatCardHeaderProps) {
  return (
    <HStack justify="space-between" align="baseline" gap="2">
      <Heading as="h2" id={id} fontSize="16px" fontWeight="semibold" color="fg">
        {title}
      </Heading>
      {caption ? (
        <Text fontSize="13px" color="fg.muted" whiteSpace="nowrap" textAlign="end">
          {caption}
        </Text>
      ) : null}
    </HStack>
  );
}

export interface StatCardProps {
  title: string;
  caption?: string;
  children: ReactNode;
}

/**
 * The shared Stats card: a labelled section on the panel surface. It renders `Card.Root` directly
 * instead of extending `SectionCard`, which stays as it is (shell.test counts its sections).
 */
export function StatCard({ title, caption, children }: StatCardProps) {
  const titleId = useId();
  return (
    <Card.Root
      as="section"
      aria-labelledby={titleId}
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="0"
    >
      <Card.Body p="4" gap="4">
        <StatCardHeader id={titleId} title={title} caption={caption} />
        {children}
      </Card.Body>
    </Card.Root>
  );
}
