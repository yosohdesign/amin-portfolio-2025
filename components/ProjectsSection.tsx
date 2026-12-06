'use client'

import { Box, Container, Heading, VStack, HStack, Text, useColorModeValue } from '@chakra-ui/react'
import { useRef, useState, useEffect } from 'react'
import { flushSync } from 'react-dom'
import ProjectCard from './ProjectCard'
import ProjectOverlay from './ProjectOverlay'
import { getPublicUrl } from '@/lib/storage'

export default function ProjectsSection() {
  const textColor = useColorModeValue('gray.600', 'gray.300')
  const projectRefs = useRef<(HTMLDivElement | null)[]>([])
  const [selectedProject, setSelectedProject] = useState<typeof projects[0] | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [sharedTransition, setSharedTransition] = useState(false)
  const sectionRef = useRef<HTMLDivElement>(null)

  const projects = [
    {
      dateRange: 'Q3–Q4 2021',
      title: 'Engaging health tracking',
      description: 'Making daily care feel easier for dialysis patients. I designed a fluid intake tracker for the d.CARE app that helps patients log fluid intake consistently in a clear and encouraging way.',
      tags: ['Behavioral design', 'Healthcare UX', 'Gamification', 'Accessibility', 'Remote testing', 'Design systems'],
      imageSrc: getPublicUrl('IMAGES', 'images/diaverum.webp', 'w=800,h=600,fit=cover,format=webp'),
      imageAlt: 'Engaging health tracking - Dialysis Patient App'
    },
    {
      dateRange: 'February 2020',
      title: 'Smarter customer portal',
      description: 'I designed a proof of concept for Alfa Laval\'s customer portal, creating flows for documentation, service, and support. The concept was well received and later moved into their production pipeline.',
      tags: ['Design sprint', 'B2B UX', 'Service design', 'Stakeholder workshops', 'Concept design', 'Enterprise UX'],
      imageSrc: getPublicUrl('IMAGES', 'images/alfalaval.webp', 'w=800,h=600,fit=cover,format=webp'),
      imageAlt: 'Smarter customer portal - Alfa Laval Customer Portal Design'
    },
    {
      dateRange: 'March 2020 – May 2020',
      title: 'Tool rentals made digital',
      description: 'I worked with Clas Ohlson to create the first full rental journey, including staff tools and customer booking flows. These designs guided the rollout of the service across three markets.',
      tags: ['Rental platform', 'Staff interface', 'Rapid prototyping', 'Multi-stakeholder', 'E-commerce', 'Service design'],
      imageSrc: getPublicUrl('IMAGES', 'images/clasohlson.webp', 'w=800,h=600,fit=cover,format=webp'),
      imageAlt: 'Tool rentals made digital - Tool Rental Service Design'
    },
    {
      dateRange: 'December 2019 – January 2020',
      title: 'Simplifying energy reports',
      description: 'I designed a reporting feature for Modity\'s customer portal that turned complex energy trading data into clear portfolio insights. The solution was implemented and well received by both Modity and their customers.',
      tags: ['Data visualization', 'Financial UX', 'Domain research', 'User stories', 'Technical design', 'B2B analytics'],
      imageSrc: getPublicUrl('IMAGES', 'images/modity.webp', 'w=800,h=600,fit=cover,format=webp'),
      imageAlt: 'Simplifying energy reports - Energy Portfolio Management Interface'
    }
  ]

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Reduced delay for faster response on mobile
          setTimeout(() => setIsVisible(true), 50)
        }
      },
      {
        threshold: 0.1, // Reduced from 0.2 to 0.1 for earlier trigger
        rootMargin: '0px 0px -30px 0px' // Reduced from -50px for earlier trigger
      }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  // Shared-element transition: the card image morphs into the case study hero.
  // Falls back to the overlay's own fade where View Transitions aren't supported.
  const canMorph = () =>
    typeof document !== 'undefined' &&
    'startViewTransition' in document &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const cardEl = (i: number | null) => (i === null ? null : projectRefs.current[i] ?? null)

  // Give the card's image, title, date, description and tags the same names as
  // their counterparts in the case study, so each part travels to its new spot.
  const nameCard = (card: HTMLElement, on: boolean) => {
    card.querySelectorAll<HTMLElement>('[data-vt]').forEach((el) => {
      if (!on) delete el.dataset.vtSkip
      if (el.dataset.vtSkip) return
      const idx = el.dataset.vtIndex
      el.style.viewTransitionName = on ? `project-${el.dataset.vt}${idx !== undefined ? `-${idx}` : ''}` : ''
    })
  }

  const [initialTag, setInitialTag] = useState<string | null>(null)

  const openProject = (i: number, tag: string | null = null) => {
    setInitialTag(tag)
    const card = cardEl(i)
    if (!canMorph() || !card) {
      setSharedTransition(false)
      setSelectedIndex(i)
      setSelectedProject(projects[i])
      return
    }
    nameCard(card, true)
    document.documentElement.dataset.vt = 'project-open'
    const t = (document as any).startViewTransition(() => {
      nameCard(card, false)
      flushSync(() => {
        setSharedTransition(true)
        setSelectedIndex(i)
        setSelectedProject(projects[i])
      })
    })
    t.finished.finally(() => delete document.documentElement.dataset.vt)
  }

  const closeProject = () => {
    const card = cardEl(selectedIndex)
    if (!sharedTransition || !canMorph() || !card) {
      setSelectedProject(null)
      return
    }
    // Only morph the parts that are on screen. After scrolling deep into a
    // case the hero is far above, and flying it down from there looks rushed,
    // so those parts simply fade out with the case instead.
    const root = document.querySelector<HTMLElement>('[data-overlay-container]')
    const named = root ? Array.from(root.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')) : []
    const scrolled = root ? root.scrollTop : 0
    let keepImage = true
    named.forEach((el) => {
      const name = el.style.viewTransitionName
      if (name === 'project-image') {
        const r = el.getBoundingClientRect()
        keepImage = r.bottom > window.innerHeight * 0.35
        if (!keepImage) el.style.viewTransitionName = 'none'
      } else if (scrolled > 40) {
        el.style.viewTransitionName = 'none'
      }
    })
    if (!keepImage || scrolled > 40) {
      card.querySelectorAll<HTMLElement>('[data-vt]').forEach((el) => {
        if (el.dataset.vt === 'image' ? !keepImage : true) el.dataset.vtSkip = '1'
      })
    }
    document.documentElement.dataset.vt = 'project-close'
    const t = (document as any).startViewTransition(() => {
      flushSync(() => setSelectedProject(null))
      nameCard(card, true)
    })
    t.finished.finally(() => {
      nameCard(card, false)
      delete document.documentElement.dataset.vt
    })
  }

  // Lets other parts of the page (Role match) open a case study by title.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const title = (e as CustomEvent<string>).detail
      const i = projects.findIndex((p) => p.title === title)
      if (i < 0) return
      projectRefs.current[i]?.scrollIntoView({ block: 'center' })
      requestAnimationFrame(() => openProject(i))
    }
    window.addEventListener('open-project', onOpen)
    return () => window.removeEventListener('open-project', onOpen)
  })

  return (
    <Box py={20} pt={{ base: 24, lg: 48 }} bg="white" id="projects" ref={sectionRef}>
      <Container maxW="container.2xl" px={{ base: 4, lg: 8 }}>
        <VStack spacing={12} align="stretch">
          {/* Section Header */}
          <HStack
            justify="space-between"
            align="end"
            opacity={isVisible ? 1 : 0}
            transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
            transition="opacity 0.6s ease-out, transform 0.6s ease-out"
          >
            <Heading
              as="h2"
              fontWeight="normal"
              color="gray.900"
              letterSpacing="-0.03em"
              lineHeight="1"
              fontSize={{ base: '4xl', lg: '5xl', xl: '6xl' }}
            >
              Selected work
            </Heading>
            <Text color="gray.500" fontSize={{ base: 'md', lg: 'lg' }} pb={1}>
              {String(projects.length).padStart(2, '0')} case studies
            </Text>
          </HStack>

          {/* Featured Project Card */}
          <Box
            opacity={isVisible ? 1 : 0}
            transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
            transition="opacity 0.6s ease-out, transform 0.6s ease-out"
            transitionDelay="0.2s"
          >
            <ProjectCard
              ref={(el) => { projectRefs.current[0] = el }}
              index={0}
              {...projects[0]}
              onClick={(tag) => openProject(0, tag ?? null)}
            />
          </Box>

          {/* Additional Case Study Cards */}
          <VStack spacing={{ base: 6, lg: 8 }} align="stretch">
            {projects.slice(1).map((project, index) => (
              <Box 
                key={index + 1}
                opacity={isVisible ? 1 : 0}
                transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                transitionDelay={`${0.4 + (index * 0.2)}s`}
              >
                <ProjectCard
                  ref={(el) => { projectRefs.current[index + 1] = el }}
                  index={index + 1}
                  {...project}
                  onClick={(tag) => openProject(index + 1, tag ?? null)}
                />
              </Box>
            ))}
          </VStack>
        </VStack>
      </Container>
      
      {/* Project Overlay */}
      {selectedProject && (
        <ProjectOverlay
          project={selectedProject}
          isOpen={!!selectedProject}
          onClose={closeProject}
          sharedTransition={sharedTransition}
          initialTag={initialTag}
        />
      )}
    </Box>
  )
}
