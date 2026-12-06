'use client'

import { Box, Heading, Text, VStack, HStack, Grid, GridItem, Tag } from '@chakra-ui/react'
import { ArrowRight } from '@phosphor-icons/react'
import { forwardRef } from 'react'

interface ProjectCardProps {
  index?: number
  dateRange: string
  title: string
  description: string
  tags: string[]
  imageSrc: string
  imageAlt: string
  /** Called with the tag when a tag was clicked, so the case opens with it highlighted. */
  onClick?: (tag?: string) => void
}

const ProjectCard = forwardRef<HTMLDivElement, ProjectCardProps>(
  ({ index, dateRange, title, description, tags, imageSrc, imageAlt, onClick }, ref) => {
    return (
      <Box
        ref={ref}
        as="article"
        role="group"
        tabIndex={0}
        aria-label={`${title}, open case study`}
        onClick={(e: React.MouseEvent<HTMLElement>) => {
          // Mouse clicks shouldn't leave a focus ring on the card after the
          // case study closes; keyboard users keep focus where they were.
          if (e.detail > 0) e.currentTarget.blur()
          const tag = (e.target as HTMLElement).closest<HTMLElement>('[data-tag]')?.dataset.tag
          onClick?.(tag)
        }}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick?.()
          }
        }}
        cursor="pointer"
        bg="white"
        p={{ base: 3, lg: 4 }}
        borderRadius="3xl"
        border="1px solid"
        borderColor="gray.200"
        transition="border-color 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease"
        _hover={{
          borderColor: 'gray.300',
          boxShadow: '0 12px 32px -12px rgba(15, 23, 42, 0.12)',
          transform: 'translateY(-2px)',
        }}
        _focusVisible={{ outline: '2px solid', outlineColor: 'gray.900', outlineOffset: '4px' }}
      >
        <Grid templateColumns={{ base: '1fr', lg: '5fr 6fr' }} gap={{ base: 0, lg: 10 }} alignItems="stretch">
          {/* Text */}
          <GridItem order={{ base: 2, lg: 1 }}>
            <VStack
              align="start"
              justify="space-between"
              spacing={6}
              h="full"
              pt={{ base: 6, lg: 6 }}
              pb={{ base: 3, lg: 6 }}
              px={{ base: 3, lg: 6 }}
            >
              <VStack align="start" spacing={{ base: 4, lg: 5 }}>
                <HStack spacing={3} color="gray.500" fontSize={{ base: 'sm', md: 'md' }} fontWeight="medium">
                  {typeof index === 'number' && (
                    <Text as="span" color="gray.400" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {String(index + 1).padStart(2, '0')}
                    </Text>
                  )}
                  {typeof index === 'number' && <Box w="16px" h="1px" bg="gray.300" />}
                  <Text as="span" data-vt="date">{dateRange}</Text>
                </HStack>

                <Heading
                  as="h3"
                  fontWeight="normal"
                  color="gray.900"
                  fontSize={{ base: '2xl', md: '3xl', lg: '4xl' }}
                  lineHeight="1.1"
                  letterSpacing="-0.02em"
                  w="fit-content"
                  data-vt="title"
                >
                  {title}
                </Heading>

                <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.600" lineHeight="1.7" fontWeight="light" maxW="56ch" data-vt="desc">
                  {description}
                </Text>

                <HStack spacing={3} flexWrap="wrap" gap={3} align="flex-start">
                  {tags.map((tag, i) => (
                    <Tag
                      key={tag}
                      data-vt="tag"
                      data-tag={tag}
                      title={`Open the case with ${tag.toLowerCase()} highlighted`}
                      data-vt-index={i}
                      size="md"
                      bg="#EBF3FF"
                      color="#2F66C9"
                      borderRadius="lg"
                      fontWeight="medium"
                      fontSize={{ base: 'sm', md: 'md' }}
                      px={4}
                      py={2}
                      _hover={{ bg: '#DCEAFE', color: '#2F66C9' }}
                      transition="all 0.2s ease"
                    >
                      {tag}
                    </Tag>
                  ))}
                </HStack>
              </VStack>

              <HStack
                spacing={2}
                color="gray.900"
                fontWeight="medium"
                fontSize={{ base: 'md', lg: 'lg' }}
                sx={{ '& svg': { transition: 'transform 0.3s ease' } }}
                _groupHover={{ '& svg': { transform: 'translateX(6px)' } }}
              >
                <Text as="span">View case study</Text>
                <ArrowRight size={18} />
              </HStack>
            </VStack>
          </GridItem>

          {/* Image */}
          <GridItem order={{ base: 1, lg: 2 }} alignSelf="center">
            {/* Same 3:2 shape as the photo and as the case study hero, so the
                picture keeps its crop while it morphs between the two. */}
            <Box
              w="full"
              aspectRatio={3 / 2}
              borderRadius="2xl"
              overflow="hidden"
              bg="gray.100"
              data-vt="image"
            >
              <Box
                as="img"
                src={imageSrc}
                alt={imageAlt}
                loading="lazy"
                w="100%"
                h="100%"
                objectFit="cover"
                transition="transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)"
                _groupHover={{ transform: 'scale(1.03)' }}
              />
            </Box>
          </GridItem>
        </Grid>
      </Box>
    )
  }
)

ProjectCard.displayName = 'ProjectCard'

export default ProjectCard
