'use client'

import {
  Box,
  Heading,
  Text,
  VStack,
  HStack,
  Tag,
  Button,
  Grid,
  GridItem,
  Image,
  IconButton,
  Container,
  useColorModeValue,
} from '@chakra-ui/react'
import { CloseIcon, ArrowBackIcon } from '@chakra-ui/icons'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getPublicUrl } from '@/lib/storage'
import Lottie from 'lottie-react'
import { TAG_PATTERNS, findTagRanges } from '@/lib/case-tag-highlights'
import { Play, Pause } from '@phosphor-icons/react'

// Tuned per clip so each tap lands about every 1.5 s. The clips were authored
// with different pauses between taps (fluid1 ~1 s, fluid2 ~1.8 s, fluid3
// ~1.25 s at 1x), so one shared speed made some feel rushed and others slow.
// Lower = slower.
const PROTOTYPE_SPEED = { fluid1: 0.65, fluid2: 1.2, fluid3: 0.85 }

// Mouse: play while hovering. Touch: tap to play, tap again to pause.
function prototypeHandlers(ref: React.MutableRefObject<any>, setHovered: (v: boolean) => void) {
  return {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      setHovered(true)
      ref.current?.play()
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      setHovered(false)
      ref.current?.pause()
    },
    onClick: () => toggle(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      toggle()
    },
    role: 'button',
    tabIndex: 0,
    'aria-label': 'Play or pause the prototype animation',
  }
  function toggle() {
    const anim = ref.current?.animationItem
    if (!anim) return
    if (anim.isPaused) {
      setHovered(true)
      ref.current.play()
    } else {
      setHovered(false)
      ref.current.pause()
    }
  }
}

// Small pill under each prototype that says it can be played. Same look as
// the case tags. A mouse sees "Hover to play", a touch screen "Tap to play".
const HOVER_DEVICE = '@media (hover: hover) and (pointer: fine)'
function PrototypeHint({ playing }: { playing: boolean }) {
  const Icon = playing ? Pause : Play
  return (
    <HStack
      as="span"
      aria-hidden
      spacing={1.5}
      px={3}
      py={1}
      flexShrink={0}
      borderRadius="lg"
      bg="#EBF3FF"
      color="#2F66C9"
      fontSize="sm"
      fontWeight="medium"
      lineHeight="1.5"
      userSelect="none"
      transition="opacity 0.2s ease"
      opacity={playing ? 0.7 : 1}
      sx={{
        '.hint-mouse': { display: 'none' },
        [HOVER_DEVICE]: {
          '.hint-mouse': { display: 'inline' },
          '.hint-touch': { display: 'none' },
        },
      }}
    >
      <Icon size={14} weight="fill" />
      {playing ? (
        <>
          <span className="hint-mouse">Playing</span>
          <span className="hint-touch">Tap to pause</span>
        </>
      ) : (
        <>
          <span className="hint-mouse">Hover to play</span>
          <span className="hint-touch">Tap to play</span>
        </>
      )}
    </HStack>
  )
}


interface ProjectOverlayProps {
  project: {
    dateRange: string
    title: string
    description: string
    tags: string[]
    imageSrc: string
    imageAlt: string
  }
  isOpen: boolean
  onClose: () => void
  /** Opened through a View Transition: the hero image morphs from the card. */
  sharedTransition?: boolean
  /** Tag clicked on the card: opens the case with that tag's passages highlighted. */
  initialTag?: string | null
}

export default function ProjectOverlay({ project, isOpen, onClose, sharedTransition = false, initialTag = null }: ProjectOverlayProps) {
  const [activeTag, setActiveTag] = useState<string | null>(initialTag)
  const bodyRef = useRef<HTMLDivElement>(null)
  // Mobile Performance Optimizations:
  // - Single intersection observer instead of multiple
  // - Hardware acceleration with translateZ(0)
  // - Reduced animation complexity on mobile
  // - Optimized CSS properties for mobile scrolling
  // - Touch-friendly scroll behavior
  
  const cardBg = useColorModeValue('white', 'white')
  const scrollRootRef = useRef<HTMLDivElement>(null)

  // During the shared-element transition only the hero is rendered. The long
  // case study (Lottie, videos, many images) mounts once the motion is done,
  // so the browser can capture the new state at once instead of freezing.
  const [showBody, setShowBody] = useState(!sharedTransition)
  useEffect(() => {
    if (showBody) return
    const id = setTimeout(() => setShowBody(true), 750)
    return () => clearTimeout(id)
  }, [showBody])
  // Tag highlights: select a tag to mark the passages of the case that show it.
  // Uses the CSS Custom Highlight API, so the text itself is never rewritten.
  const headerTagsRef = useRef<HTMLDivElement>(null)
  const [tagsPinned, setTagsPinned] = useState(false)
  // The case covers the page, so the hero gallery behind it can rest.
  useEffect(() => {
    document.documentElement.dataset.modalOpen = 'true'
    return () => { delete document.documentElement.dataset.modalOpen }
  }, [])

  // On scroll: pin the tag row once the header tags have left the screen, and
  // keep the close button level with the title until it reaches the top bar,
  // where it then stays.
  useEffect(() => {
    const root = scrollRootRef.current
    if (!root) return
    let frame = 0
    const update = () => {
      frame = 0
      const rootTop = root.getBoundingClientRect().top
      const tags = headerTagsRef.current
      if (tags) setTagsPinned(tags.getBoundingClientRect().bottom < rootTop + 72)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    root.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      root.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    const reg = (typeof CSS !== 'undefined' && 'highlights' in CSS) ? CSS.highlights : null
    const pattern = activeTag ? TAG_PATTERNS[project.title]?.[activeTag] : undefined
    if (!reg || !pattern || !showBody || !bodyRef.current) {
      reg?.delete('case-tag')
      return
    }
    // Wait a frame so the body has laid out after mounting.
    const id = requestAnimationFrame(() => {
      const root = scrollRootRef.current
      if (!bodyRef.current || !root) return
      const ranges = findTagRanges(bodyRef.current, pattern)
      reg.set('case-tag', new Highlight(...ranges))
      // Bring the first marked passage into view if none is on screen yet.
      const rootRect = root.getBoundingClientRect()
      const onScreen = ranges.some((r) => {
        const b = r.getBoundingClientRect()
        return b.bottom > rootRect.top + 80 && b.top < rootRect.bottom - 40
      })
      if (!onScreen && ranges[0]) {
        const b = ranges[0].getBoundingClientRect()
        root.scrollTo({ top: Math.max(0, b.top - rootRect.top + root.scrollTop - root.clientHeight * 0.3), behavior: 'smooth' })
      }
    })
    return () => {
      cancelAnimationFrame(id)
      reg.delete('case-tag')
    }
  }, [activeTag, showBody, project.title])

  const tlDrRef = useRef<HTMLDivElement>(null)
  const backgroundRef = useRef<HTMLDivElement>(null)
  const roleRef = useRef<HTMLDivElement>(null)
  const toolsRef = useRef<HTMLDivElement>(null)
  const challengeRef = useRef<HTMLDivElement>(null)
  const processRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const conclusionRef = useRef<HTMLDivElement>(null)
  
  const [fluid1Animation, setFluid1Animation] = useState(null)
  const [fluid2Animation, setFluid2Animation] = useState(null)
  const [fluid3Animation, setFluid3Animation] = useState(null)
  
  const [isHovered1, setIsHovered1] = useState(false)
  const [isHovered2, setIsHovered2] = useState(false)
  const [isHovered3, setIsHovered3] = useState(false)
  
  const fluid1Ref = useRef<any>(null)
  const fluid2Ref = useRef<any>(null)
  const fluid3Ref = useRef<any>(null)
  
  const animationsRef = useRef(null)
  
  // Add state for closing animation
  const [isClosing, setIsClosing] = useState(false)
  
  // Manual Intersection Observer setup for content sections
  const [tlDrInView, setTlDrInView] = useState(false)
  const [backgroundInView, setBackgroundInView] = useState(false)
  const [roleInView, setRoleInView] = useState(false)
  const [toolsInView, setToolsInView] = useState(false)
  const [challengeInView, setChallengeInView] = useState(false)
  const [processInView, setProcessInView] = useState(false)
  const [resultsInView, setResultsInView] = useState(false)
  const [conclusionInView, setConclusionInView] = useState(false)

  // Optimized intersection observer for mobile performance
  const observerRef = useRef<IntersectionObserver | null>(null)

  // Mobile detection for performance optimization
  const [isMobile, setIsMobile] = useState(false)
  
  useEffect(() => {
    const checkMobile = () => {
      // More comprehensive mobile detection
      const mobile = window.innerWidth < 768 || 
                    'ontouchstart' in window || 
                    navigator.maxTouchPoints > 0 ||
                    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      
      setIsMobile(mobile)
      console.log('Mobile detection:', { 
        width: window.innerWidth, 
        isMobile: mobile,
        userAgent: navigator.userAgent,
        touchPoints: navigator.maxTouchPoints,
        hasTouch: 'ontouchstart' in window
      })
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Helper function for mobile-optimized transitions
  const getMobileTransition = (desktopTransition: string, mobileTransition: string = "opacity 0.3s ease-out") => {
    return isMobile ? mobileTransition : desktopTransition
  }

  // Handle closing animation
  // Names that pair these elements with the same parts of the clicked card.
  const vtName = (name: string) => (sharedTransition ? { viewTransitionName: name } : undefined)

  const handleClose = () => {
    // The parent runs a View Transition back to the card, so close at once.
    if (sharedTransition) {
      onClose()
      return
    }
    setIsClosing(true)
    // Wait for animation to complete before actually closing
    setTimeout(() => {
      onClose()
    }, 300) // Match the animation duration
  }



  // Keep the latest close handler without re-running the scroll lock on every
  // render. Re-running it unlocked and re-locked the page mid-animation, which
  // cancelled the opening transition on the d.CARE case.
  const handleCloseRef = useRef(handleClose)
  handleCloseRef.current = handleClose

  // Reset closing state when overlay opens
  useEffect(() => {
    if (isOpen) {
      setIsClosing(false)
    }
  }, [isOpen])

  // Add CSS keyframes for contentSlideIn and contentSlideOut animations
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = `
      @keyframes contentSlideIn {
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      @keyframes contentSlideOut {
        to {
          opacity: 0;
          transform: translateY(20px);
        }
      }
    `
    document.head.appendChild(style)
    
    return () => {
      document.head.removeChild(style)
    }
  }, [])

  // Load Lottie animations
  useEffect(() => {
            if (showBody && project.title === 'Engaging health tracking') {
      const loadAnimations = async () => {
        try {
          console.log('Loading Lottie animations...')
          const [fluid1Res, fluid2Res, fluid3Res] = await Promise.all([
            fetch(getPublicUrl('ANIMATIONS', 'animations/fluid1.json')),
            fetch(getPublicUrl('ANIMATIONS', 'animations/fluid2.json')),
            fetch(getPublicUrl('ANIMATIONS', 'animations/fluid3.json'))
          ])
          
          if (!fluid1Res.ok || !fluid2Res.ok || !fluid3Res.ok) {
            throw new Error('Failed to fetch animations')
          }
          
          const [fluid1, fluid2, fluid3] = await Promise.all([
            fluid1Res.json(),
            fluid2Res.json(),
            fluid3Res.json()
          ])
          
          console.log('Animations loaded successfully:', { fluid1, fluid2, fluid3 })
          console.log('Setting animation states...')
          setFluid1Animation(fluid1)
          setFluid2Animation(fluid2)
          setFluid3Animation(fluid3)
          console.log('Animation states set')
        } catch (error) {
          console.error('Error loading animations:', error)
        }
      }
      
      loadAnimations()
    }
  }, [project.title, showBody])

  // Set animation speeds
  useEffect(() => {
    if (fluid1Ref.current) fluid1Ref.current.setSpeed(PROTOTYPE_SPEED.fluid1)
    if (fluid2Ref.current) fluid2Ref.current.setSpeed(PROTOTYPE_SPEED.fluid2)
    if (fluid3Ref.current) fluid3Ref.current.setSpeed(PROTOTYPE_SPEED.fluid3)
  }, [fluid1Animation, fluid2Animation, fluid3Animation, showBody])



  // Debug section visibility states
  useEffect(() => {
    console.log('Section visibility states:', {
      tlDrInView,
      backgroundInView,
      roleInView,
      toolsInView,
      challengeInView,
      processInView,
      resultsInView,
      conclusionInView,
      isMobile
    })
  }, [tlDrInView, backgroundInView, roleInView, toolsInView, challengeInView, processInView, resultsInView, conclusionInView, isMobile])

  // Single intersection observer for all content sections (optimized for mobile)
  useEffect(() => {
    const sectionRefs = [
      { ref: tlDrRef, setter: setTlDrInView },
      { ref: backgroundRef, setter: setBackgroundInView },
      { ref: roleRef, setter: setRoleInView },
      { ref: toolsRef, setter: setToolsInView },
      { ref: challengeRef, setter: setChallengeInView },
      { ref: processRef, setter: setProcessInView },
      { ref: resultsRef, setter: setResultsInView },
      { ref: conclusionRef, setter: setConclusionInView }
    ]

    console.log('Setting up intersection observer:', { isMobile, sectionRefs: sectionRefs.map(s => ({ 
      ref: s.ref.current, 
      hasRef: !!s.ref.current 
    })) })

    // Create single observer for better mobile performance
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          const section = sectionRefs.find(s => s.ref.current === entry.target)
          if (section && entry.isIntersecting) {
            console.log('Section in view:', { 
              section: section?.ref.current?.textContent?.slice(0, 50), 
              isIntersecting: entry.isIntersecting,
              isMobile 
            })
            section.setter(true)
          }
        })
      },
      { 
        threshold: 0.1, 
        rootMargin: isMobile ? '-20px' : '-50px' // Smaller margin on mobile for better detection
      }
    )

    // Observe all sections
    sectionRefs.forEach(({ ref }) => {
      if (ref.current) {
        observerRef.current?.observe(ref.current)
        console.log('Observing section:', ref.current.textContent?.slice(0, 50))
      }
    })

    // Fallback: If on mobile, ensure all sections are visible after a short delay
    if (isMobile) {
      const fallbackTimer = setTimeout(() => {
        sectionRefs.forEach(({ setter }) => {
          setter(true)
        })
        console.log('Mobile fallback: All sections set to visible')
      }, 1000) // 1 second delay

      return () => {
        clearTimeout(fallbackTimer)
        if (observerRef.current) {
          observerRef.current.disconnect()
        }
      }
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
    }
  }, [isMobile, showBody]) // Re-run when mobile state changes or the body mounts

  useLayoutEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseRef.current()
      }
    }

      // Optimized scroll prevention using CSS instead of event blocking
  const preventBackgroundScroll = (e: TouchEvent) => {
    // Early return if already locked to avoid unnecessary processing
    if (document.body.dataset.scrollLocked) return
    
    const target = e.target as Element
    if (!target.closest('[data-overlay-container]')) {
      // Use CSS-based prevention instead of preventDefault for better performance
      const body = document.body
      body.dataset.scrollLocked = 'true'
      body.style.overflow = 'hidden'
      body.style.position = 'fixed'
      body.style.top = `-${window.scrollY}px`
      body.style.width = '100%'
    }
  }

  // Optimized wheel prevention using CSS
  const preventBackgroundWheel = (e: WheelEvent) => {
    // Early return if already locked to avoid unnecessary processing
    if (document.body.dataset.scrollLocked) return
    
    const target = e.target as Element
    if (!target.closest('[data-overlay-container]')) {
      // Use CSS-based prevention instead of preventDefault for better performance
      const body = document.body
      body.dataset.scrollLocked = 'true'
      body.style.overflow = 'hidden'
      body.style.position = 'fixed'
      body.style.top = `-${window.scrollY}px`
      body.style.width = '100%'
    }
  }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      document.addEventListener('touchmove', preventBackgroundScroll, { passive: true })
      document.addEventListener('wheel', preventBackgroundWheel, { passive: true })
      
      // Enhanced body lock for mobile
      const scrollY = window.scrollY
      const body = document.body
      
      // Store current scroll position and lock body
      body.style.position = 'fixed'
      body.style.top = `-${scrollY}px`
      body.style.width = '100%'
      body.style.overflow = 'hidden'
      body.style.touchAction = 'none'
      
      // Store scroll position for restoration
      body.dataset.scrollY = scrollY.toString()
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.removeEventListener('touchmove', preventBackgroundScroll)
      document.removeEventListener('wheel', preventBackgroundWheel)
      
      // Restore scroll position and body styles
      const body = document.body
      const scrollY = body.dataset.scrollY
      
      if (scrollY) {
        body.style.position = ''
        body.style.top = ''
        body.style.width = ''
        body.style.overflow = ''
        body.style.touchAction = ''
        delete body.dataset.scrollLocked
        
        // Restore scroll position
        window.scrollTo(0, parseInt(scrollY))
        delete body.dataset.scrollY
      }
    }
  }, [isOpen])

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose()
    }
  }

  if (!isOpen) return null

  return (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          zIndex={1000}
          onClick={handleBackdropClick}
                  style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overscrollBehavior: 'none',
          touchAction: 'none',
          // Performance optimizations for mobile
          WebkitTransform: 'translateZ(0)', // Force hardware acceleration
          transform: 'translateZ(0)', // Force hardware acceleration
        }}
        >
          {/* White backdrop that fades in/out */}
      <Box
        position="absolute"
        top={0}
        left={0}
        right={0}
        bottom={0}
        backgroundColor="white"
        zIndex={1000}
        opacity={sharedTransition || isClosing ? 1 : 0}
        animation={sharedTransition ? 'none' : isClosing ? "fadeOut 0.3s ease-in forwards" : "fadeIn 0.4s ease-out forwards"}
        sx={{
          '@keyframes fadeIn': {
            '0%': { opacity: 0 },
            '100%': { opacity: 1 }
          },
          '@keyframes fadeOut': {
            '0%': { opacity: 1 },
            '100%': { opacity: 0 }
          }
        }}
      />
      
      {/* Container background */}
      <Box
        width="100vw"
        height="100vh"
        backgroundColor={cardBg}
        borderRadius="0"
        border="none"
        overflow="auto"
        zIndex={1001}
        opacity={sharedTransition || isClosing ? 1 : 0}
        transform={sharedTransition || isClosing ? "scale(1) translateY(0)" : "scale(0.95)"}
        animation={sharedTransition ? 'none' : isClosing ? "slideOut 0.3s ease-in forwards" : "slideIn 0.5s ease-out forwards"}
        data-overlay-container
        ref={scrollRootRef}
        sx={{
          // Optimized scrolling for overlay content
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y', // Allow vertical scrolling only
          // Animation keyframes
          '@keyframes slideIn': {
            '0%': { 
              opacity: 0, 
              transform: 'scale(0.95) translateY(20px)' 
            },
            '100%': { 
              opacity: 1, 
              transform: 'scale(1) translateY(0)' 
            }
          },
          '@keyframes slideOut': {
            '0%': { 
              opacity: 1, 
              transform: 'scale(1) translateY(0)' 
            },
            '100%': { 
              opacity: 0, 
              transform: 'scale(0.95) translateY(20px)' 
            }
          }
        }}
      >

                        <Container maxW="container.2xl" py={8} pt={16}>
                        {/* Pinned tag row: appears once the header tags scroll away, so
                            any tag can highlight its passages from anywhere in the case. */}
                        <Box position="sticky" top={0} h={0} zIndex={5} mt={-16} mb={16}>
                          <Box
                            position="absolute"
                            top={0}
                            left={-4}
                            right={-4}
                            px={4}
                            bg={tagsPinned ? 'white' : 'transparent'}
                            borderBottom="1px solid"
                            borderColor={tagsPinned ? 'gray.200' : 'transparent'}
                            transition="background-color 0.2s ease, border-color 0.2s ease"
                            pointerEvents={tagsPinned ? 'auto' : 'none'}
                          >
                            <HStack maxW="1000px" mx="auto" h={{ base: '64px', md: '72px' }} pr="56px">
                          <HStack
                            spacing={2}
                            minW={0}
                            flex={1}
                            overflowX="auto"
                            pointerEvents={tagsPinned ? 'auto' : 'none'}
                            opacity={tagsPinned ? 1 : 0}
                            transform={tagsPinned ? 'translateY(0)' : 'translateY(-6px)'}
                            transition="opacity 0.2s ease, transform 0.2s ease"
                            aria-hidden={!tagsPinned}
                            sx={{
                              scrollbarWidth: 'none',
                              '&::-webkit-scrollbar': { display: 'none' },
                              // Soft edge where the row continues off screen on small widths.
                              '@media (max-width: 61.99em)': { maskImage: 'linear-gradient(to right, black calc(100% - 28px), transparent)' },
                            }}
                          >
                            {project.tags.map((tag) => (
                              <Tag
                                key={tag}
                                as="button"
                                type="button"
                                tabIndex={tagsPinned ? 0 : -1}
                                aria-pressed={activeTag === tag}
                                onClick={() => setActiveTag((cur) => (cur === tag ? null : tag))}
                                size="md"
                                flexShrink={0}
                                bg={activeTag === tag ? '#2F66C9' : '#EBF3FF'}
                                color={activeTag === tag ? 'white' : '#2F66C9'}
                                borderRadius="lg"
                                fontWeight="medium"
                                fontSize="sm"
                                px={3}
                                py={1.5}
                                transitionProperty="background-color, color"
                                transitionDuration="0.15s"
                                _hover={{ bg: activeTag === tag ? '#2858B0' : '#DCEAFE', cursor: 'pointer' }}
                              >
                                {tag}
                              </Tag>
                            ))}
                          </HStack>
                            </HStack>
                          </Box>
                        </Box>

                        {/* Close button: starts level with the title and stays at the top
                            while scrolling (pure CSS sticky, so it never lags behind). */}
                        <Box position="sticky" top={{ base: '19px', md: '14px' }} h={0} zIndex={6} maxW="1000px" mx="auto" display="flex" justifyContent="flex-end">
                          <IconButton
                            aria-label="Close case study"
                            icon={<CloseIcon boxSize={3} />}
                            mt={{ base: '-7px', md: '2px' }}
                            bg="white"
                            color="gray.800"
                            border="1px solid"
                            borderColor="gray.300"
                            borderRadius="lg"
                            size="md"
                            _hover={{ bg: 'gray.50', borderColor: 'gray.400' }}
                            onClick={handleClose}
                          />
                        </Box>
              {/* First Section - Card Layout (Stacked) */}
              <Box maxW="1000px" mx="auto" w="full">
                <VStack spacing={8} align="stretch">
                  {/* Content Section */}
                  <VStack align="start" spacing={6} w="full">
                        {/* Title */}
                          <Heading
                            as="h3"
                            fontWeight="normal"
                            color="gray.900"
                            letterSpacing="-0.02em"
                            fontSize={{ base: '2xl', md: '3xl', lg: '4xl' }}
                            lineHeight="1.1"
                  style={vtName('project-title')}
                  opacity={sharedTransition || isClosing ? 1 : 0}
                  transform={sharedTransition || isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={sharedTransition ? 'none' : isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.2s forwards"}
                  sx={{
                    '@keyframes contentSlideIn': {
                      '0%': { 
                        opacity: 0, 
                        transform: 'translateY(20px)' 
                      },
                      '100%': { 
                        opacity: 1, 
                        transform: 'translateY(0)' 
                      }
                    },
                    '@keyframes contentSlideOut': {
                      '0%': { 
                        opacity: 1, 
                        transform: 'translateY(0)' 
                      },
                      '100%': { 
                        opacity: 0, 
                        transform: 'translateY(20px)' 
                      }
                    }
                  }}
                          >
                            {project.title}
                          </Heading>

                        {/* Date */}
                <Text 
                  fontSize={{ base: 'sm', md: 'md' }} 
                  color="gray.500" 
                  fontWeight="medium"
                  w="fit-content"
                  style={vtName('project-date')}
                  opacity={sharedTransition || isClosing ? 1 : 0}
                  transform={sharedTransition || isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={sharedTransition ? 'none' : isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.3s forwards"}
                >
                            {project.dateRange}
                          </Text>

                        {/* Description */}
                <Text 
                  fontSize={{ base: 'md', lg: 'lg' }} 
                  color="gray.600" 
                  lineHeight="1.7" 
                  fontWeight="light"
                  style={vtName('project-desc')}
                  opacity={sharedTransition || isClosing ? 1 : 0}
                  transform={sharedTransition || isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={sharedTransition ? 'none' : isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.4s forwards"}
                >
                            {project.description}
                          </Text>

                        {/* Tags */}
                        <HStack ref={headerTagsRef} spacing={3} flexWrap="wrap" gap={3} mb={{ base: 0, lg: 6 }} align="flex-start">
                          {project.tags.map((tag, index) => (
                    <Tag
                      key={index}
                                as="button"
                                type="button"
                                aria-pressed={activeTag === tag}
                                title={activeTag === tag ? 'Clear highlight' : `Highlight where ${tag.toLowerCase()} shows up in this case`}
                                onClick={() => setActiveTag((cur) => (cur === tag ? null : tag))}
                                size="md"
                                bg={activeTag === tag ? '#2F66C9' : '#EBF3FF'}
                                color={activeTag === tag ? 'white' : '#2F66C9'}
                                borderRadius="lg"
                                fontWeight="medium"
                                fontSize={{ base: 'sm', md: 'md' }}
                                px={4}
                                py={2}
                                transitionProperty="background-color, color"
                                transitionDuration="0.15s"
                                _hover={{ bg: activeTag === tag ? '#2858B0' : '#DCEAFE', cursor: 'pointer' }}
                      style={vtName(`project-tag-${index}`)}
                      opacity={sharedTransition || isClosing ? 1 : 0}
                      transform={sharedTransition || isClosing ? "translateY(0)" : "translateY(20px)"}
                      animation={sharedTransition ? 'none' : isClosing ? "contentSlideOut 0.3s ease-in forwards" : `contentSlideIn 0.6s ease-out ${0.5 + (index * 0.1)}s forwards`}
                              >
                                {tag}
                              </Tag>
                          ))}
                        </HStack>
                      </VStack>

                                         {/* Image Section */}
                     <Box w="full">
                <Box
                        w="full"
                        aspectRatio={3 / 2}
                        borderRadius="2xl"
                        overflow="hidden"
                  style={vtName('project-image')}
                  opacity={sharedTransition || isClosing ? 1 : 0}
                  transform={sharedTransition || isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={sharedTransition ? 'none' : isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.6s forwards"}
                      >
                  <Image
                          src={project.imageSrc}
                          alt={project.imageAlt}
                    w="full"
                    h="full"
                    objectFit="cover"
                    borderRadius="12px"
                  />
                    </Box>
              </Box>
                  </VStack>
                </Box>

              <CaseGlance title={project.title} timeline={project.dateRange} />

              {/* Second Section - Additional Case Study Content (Full Width) */}
              {showBody && (
              <VStack ref={bodyRef} align="start" spacing={12} pt={16} pb={20} w="full" maxW="1000px" mx="auto" sx={CASE_READING_SX}>
                {project.title === 'Engaging health tracking' ? (
                  <>
                    
                    {/* TL;DR Section */}
                <Box
                      ref={tlDrRef}
                  data-section="tl-dr"
                  opacity={tlDrInView || isMobile ? 1 : 0}
                  transform={tlDrInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <Box
                        bg="#F8FAFC"
                        border="1px solid"
                        borderColor="#E2E8F0"
                        borderRadius="xl"
                        p={6}
                        mb={6}
                      >
                        <Text fontSize="lg" fontWeight="bold" color="black" mb={3}>
                          TL;DR
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.7" fontWeight="normal">
                          I created a fluid intake tracker for the d.CARE app that made daily monitoring easier and more engaging for dialysis patients. By adding streaks, daily tips, and simple edit flows, I turned a repetitive task into a motivating habit. The feature launched successfully with the rebranded app, praised as "fun, useful, super," and highlights my strength in leading remote-first, patient-centered design.
                        </Text>
                      </Box>
                </Box>

                    {/* Background Section */}
                <Box
                      ref={backgroundRef}
                  data-section="background"
                  opacity={backgroundInView || isMobile ? 1 : 0}
                  transform={backgroundInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <VStack align="start" spacing={6}>
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          Background
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          The client provides renal care to 38,000 patients across 23 countries. Their digital platform, d.CARE, had been mainly used for viewing lab results.
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          I observed that fluid intake management was a critical pain point for dialysis patients. For those not producing urine, accurate tracking is essential but often neglected. At the same time, healthcare teams lacked reliable data to support patient care. This gap made fluid tracking a high-impact opportunity for both patients and clinicians.
                        </Text>
                        
                      </VStack>
                </Box>

                    {/* My Role Section */}
                <Box
                      ref={roleRef}
                  data-section="role"
                  opacity={roleInView || isMobile ? 1 : 0}
                  transform={roleInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <VStack align="start" spacing={6} pt={8}>
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          My role
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                          I was the lead designer, responsible for:
                        </Text>
                        <Box pl={4}>
                          <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                            • Research and analysis of patient and stakeholder needs
                            <br />• Ideation, user flows, and prototyping in Figma
                            <br />• UX and UI design for onboarding, logging, and gamification features
                            <br />• Contributing to branding and illustration integration
                            <br />• Collaborating with engineers to assess feasibility
                            <br />• Documenting designs in Figma for consistency across the product
                          </Text>
                        </Box>
                        
                      </VStack>
                </Box>

                    {/* Tools and ways of working Section */}
                <Box
                      ref={toolsRef}
                  data-section="tools"
                  opacity={toolsInView || isMobile ? 1 : 0}
                  transform={toolsInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <VStack align="start" spacing={6} pt={8}>
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          Tools and ways of working
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                          This was the first remote-first project with this client during the pandemic, so we had to adapt our tools and processes:
                        </Text>
                        <Box pl={4}>
                          <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                            • <Text as="span" fontWeight="semibold">Figma</Text> – used for prototyping, design system documentation, and real-time collaboration with engineers and stakeholders
                            <br />• <Text as="span" fontWeight="semibold">Remote workshops</Text> – adapted traditional co-creation sessions with stakeholders and clinicians into flexible online formats
                            <br />• <Text as="span" fontWeight="semibold">Remote user testing</Text> – facilitated by nurses with selected patients, supported by digital tools for collecting feedback
                            <br />• <Text as="span" fontWeight="semibold">Continuous communication</Text> – frequent syncs with engineering and stakeholders to problem-solve quickly and keep alignment despite distributed teams
                          </Text>
                        </Box>
                      </VStack>
                </Box>

                    {/* Challenge Section */}
                <Box
                      ref={challengeRef}
                  data-section="challenge"
                  opacity={challengeInView || isMobile ? 1 : 0}
                  transform={challengeInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <VStack align="start" spacing={6} pt={8}>
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          Challenge
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                          Changing patient behavior is difficult, and fluid intake is one of the hardest aspects for dialysis patients to manage. The challenge was to create an experience that:
                        </Text>
                        <Box pl={4}>
                          <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                            • Encouraged daily input without feeling like a burden
                            <br />• Motivated patients to stay within safe intake levels
                            <br />• Provided clinicians with accurate data for treatment discussions
                            <br />• Worked well for elderly patients with varying digital literacy
                          </Text>
                        </Box>
                        
                      </VStack>
                </Box>

                    {/* Process and solution Section */}
                <Box
                      ref={processRef}
                  data-section="process"
                  opacity={processInView || isMobile ? 1 : 0}
                  transform={processInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                      style={{ 
                        width: '100%',
                        // Force visibility on mobile as fallback
                        ...(isMobile && { 
                          opacity: 1, 
                          transform: 'translateY(0)',
                          visibility: 'visible'
                        })
                      }}
                    >
                      <VStack align="start" spacing={6} pt={8} w="full">
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          Process and solution
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                          <Text as="span" fontWeight="semibold">Research & alignment</Text>
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          I reviewed insights from previous internal research and conducted workshops with stakeholders to clarify goals. I noticed that earlier concepts had focused mainly on data accuracy, but less on patient motivation. This observation shaped my design direction: make the experience as motivating as it is precise.
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                          <Text as="span" fontWeight="semibold">Concept & prototyping</Text>
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          I mapped user stories with stakeholders and translated them into initial flows. Given the sensitivity of dialysis care, I decided to prototype early and often in Figma so we could validate flows remotely.
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mt={3}>
                          Key design elements included:
                        </Text>
                        <Box pl={4} mb={4}>
                          <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                            • Onboarding to explain why logging matters
                            <br />• Fluid logging with simple add/edit flows
                            <br />• Gamification with streak cards to reward consistency
                            <br />• Customization so patients could adapt the tool to their habits
                            <br />• Guidance via "Thirst tips" for practical daily advice
                          </Text>
                        </Box>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                          <Text as="span" fontWeight="semibold">Design & systems</Text>
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          I created a design system in Figma for consistency across screens and alignment with the client's recent rebrand. I noticed that accessibility would be critical (elderly patients, small devices), so I made decisions on contrast, typography, and interaction size accordingly.
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                          <Text as="span" fontWeight="semibold">Delivery & validation</Text>
                        </Text>
                        <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                          I worked closely with engineers to ensure all states and interactions were documented, reducing ambiguity in handoff. Pandemic restrictions limited formal usability testing, so I adapted by coordinating nurse-facilitated feedback sessions with patients. This decision gave us practical validation while respecting safety constraints.
                        </Text>
                      </VStack>

                      {/* Lottie Animations */}
                  <VStack spacing={6} align="center" pt={12} w="full" ref={animationsRef} data-section="animations">
                        {/* Responsive grid layout: mobile (stacked), sm+ (3-column) */}
                        <Box 
                          w="full"
                          display="grid"
                          gridTemplateColumns={{
                            base: "1fr",           // Mobile: single column
                            sm: "repeat(3, 1fr)"   // sm and up: 3 columns
                          }}
                          gap={{ base: 12, sm: 16, lg: 32 }}
                          alignItems="center"
                        >
                          {/* Animation 1 */}
                          <Box 
                            w={{ base: "80%", sm: "full" }}
                            minH={{ base: "300px", sm: "350px", lg: "400px" }}
                            borderRadius="3xl" 
                            overflow="hidden"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            mx={{ base: "auto", sm: "0" }}
                            flexDirection="column"
                            gap={4}
                            {...prototypeHandlers(fluid1Ref, setIsHovered1)}
                            cursor="pointer"
                            _focusVisible={{ outline: '2px solid #2F66C9', outlineOffset: '4px' }}
                          >
                            {fluid1Animation ? (
                              <Lottie
                                lottieRef={fluid1Ref}
                                animationData={fluid1Animation}
                                loop={true}
                                autoplay={false}
                                style={{ width: '100%', height: '100%' }}
                              />
                            ) : (
                              <Text fontSize="sm" color="gray.500">Loading animation 1... {fluid1Animation ? 'Loaded' : 'Not loaded'}</Text>
                            )}
                            {fluid1Animation && <PrototypeHint playing={isHovered1} />}
                          </Box>

                          {/* Animation 2 */}
                          <Box 
                            w={{ base: "80%", sm: "full" }}
                            minH={{ base: "300px", sm: "350px", lg: "400px" }}
                            borderRadius="3xl" 
                            overflow="hidden"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            mx={{ base: "auto", sm: "0" }}
                            flexDirection="column"
                            gap={4}
                            {...prototypeHandlers(fluid2Ref, setIsHovered2)}
                            cursor="pointer"
                            _focusVisible={{ outline: '2px solid #2F66C9', outlineOffset: '4px' }}
                          >
                            {fluid2Animation ? (
                              <Lottie
                                lottieRef={fluid2Ref}
                                animationData={fluid2Animation}
                                loop={true}
                                autoplay={false}
                                style={{ width: '100%', height: '100%' }}
                              />
                            ) : (
                              <Text fontSize="sm" color="gray.500">Loading animation...</Text>
                            )}
                            {fluid2Animation && <PrototypeHint playing={isHovered2} />}
                          </Box>

                          {/* Animation 3 */}
                          <Box 
                            w={{ base: "80%", sm: "full" }}
                            minH={{ base: "300px", sm: "350px", lg: "400px" }}
                            borderRadius="3xl" 
                            overflow="hidden"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            mx={{ base: "auto", sm: "0" }}
                            flexDirection="column"
                            gap={4}
                            {...prototypeHandlers(fluid3Ref, setIsHovered3)}
                            cursor="pointer"
                            _focusVisible={{ outline: '2px solid #2F66C9', outlineOffset: '4px' }}
                          >
                            {fluid3Animation ? (
                              <Lottie
                                lottieRef={fluid3Ref}
                                animationData={fluid3Animation}
                                loop={true}
                                autoplay={false}
                                style={{ width: '100%', height: '100%' }}
                              />
                            ) : (
                              <Text fontSize="sm" color="gray.500">Loading animation...</Text>
                            )}
                            {fluid3Animation && <PrototypeHint playing={isHovered3} />}
                          </Box>
                        </Box>
                      </VStack>

                      {/* Feature Cards Section */}
                      <VStack spacing={{ base: 12, md: 8, lg: 8 }} align="center" pt={{ base: 20, md: 16, lg: 16 }} w="full">
                        {/* Mobile: Stacked layout (base) */}
                        <Box 
                          w="full"
                          display={{ base: "block", sm: "none", md: "none" }}
                        >
                          <VStack spacing={12} align="center" w="full">
                            {/* Gamification Card - Mobile */}
                            <VStack spacing={6} align="center" w="full">
                              <Box 
                                w="80%"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                mx="auto"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/gamification.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Gamification feature"
                                  w="full"
                                  h="auto"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="center" w="80%" mx="auto" textAlign="center">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Gamification
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Use of patient-centric gamification to improve patient engagement by making their experience more personalized.
                                </Text>
                              </VStack>
                            </VStack>

                            {/* Customization Card - Mobile */}
                            <VStack spacing={6} align="center" w="full">
                              <Box 
                                w="80%"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                mx="auto"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/customization.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Customization feature"
                                  w="full"
                                  h="auto"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="center" w="80%" mx="auto" textAlign="center">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Customization
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Customization allows our patients to optimize their experience with the feature, and also giving them the sense of control.
                                </Text>
                              </VStack>
                            </VStack>

                            {/* Guidance Card - Mobile */}
                            <VStack spacing={6} align="center" w="full">
                              <Box 
                                w="80%"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                mx="auto"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/guidelines.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Guidelines feature"
                                  w="full"
                                  h="auto"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="center" w="80%" mx="auto" textAlign="center">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Guidelines
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Provide the patient successively with guidance through daily tips on how they can more easily manage their fluid intake.
                                </Text>
                              </VStack>
                            </VStack>
                          </VStack>
                        </Box>

                        {/* sm: Side-by-side layout (image left, text right) */}
                        <Box 
                          w="full"
                          display={{ base: "none", sm: "block", md: "none" }}
                        >
                          <VStack spacing={8} align="stretch" w="full">
                            {/* Gamification Card - Side by side */}
                            <Box 
                              display="grid"
                              gridTemplateColumns="0.3fr 0.7fr"
                              gap={6}
                              alignItems="center"
                              minH="200px"
                            >
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/gamification.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Gamification feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={4} align="start" justify="center" h="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Gamification
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Use of patient-centric gamification to improve patient engagement by making their experience more personalized.
                                </Text>
                              </VStack>
                            </Box>

                            {/* Customization Card - Side by side */}
                            <Box 
                              display="grid"
                              gridTemplateColumns="0.3fr 0.7fr"
                              gap={6}
                              alignItems="center"
                              minH="200px"
                            >
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/customization.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Customization feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={4} align="start" justify="center" h="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Customization
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Customization allows our patients to optimize their experience with the feature, and also giving them the sense of control.
                                </Text>
                              </VStack>
                            </Box>

                            {/* Guidance Card - Side by side */}
                            <Box 
                              display="grid"
                              gridTemplateColumns="0.3fr 0.7fr"
                              gap={6}
                              alignItems="center"
                              minH="200px"
                            >
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/guidelines.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Guidelines feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={4} align="start" justify="center" h="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Guidelines
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Provide the patient successively with guidance through daily tips on how they can more easily manage their fluid intake.
                                </Text>
                              </VStack>
                            </Box>
                          </VStack>
                        </Box>

                        {/* md and up: 3-column grid layout */}
                        <Box 
                          w="full"
                          display={{ base: "none", sm: "none", md: "block" }}
                        >
                          <Box 
                            w="full"
                            display="grid"
                            gridTemplateColumns={{
                              base: "1fr",           // Mobile: single column
                              md: "repeat(3, 1fr)"   // md and up: 3 columns
                            }}
                            gap={{ base: 12, md: 16, lg: 32 }}
                            alignItems="start"
                          >
                            {/* Gamification Card - 3-column */}
                            <VStack spacing={6} align="start" w="full">
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                aspectRatio="1"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/gamification.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Gamification feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="start" w="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Gamification
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Use of patient-centric gamification to improve patient engagement by making their experience more personalized.
                                </Text>
                              </VStack>
                            </VStack>

                            {/* Customization Card - 3-column */}
                            <VStack spacing={6} align="start" w="full">
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                aspectRatio="1"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/customization.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Customization feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="start" w="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Customization
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Customization allows our patients to optimize their experience with the feature, and also giving them the sense of control.
                                </Text>
                              </VStack>
                            </VStack>

                            {/* Guidance Card - 3-column */}
                            <VStack spacing={6} align="start" w="full">
                              <Box 
                                w="full"
                                borderRadius="3xl" 
                                overflow="hidden"
                                boxShadow="lg"
                                bg="white"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                aspectRatio="1"
                              >
                                <Image
                                  src={getPublicUrl('IMAGES', 'images/guidelines.webp', 'w=600,h=400,fit=cover,format=webp')}
                                  alt="Guidelines feature"
                                  w="full"
                                  h="full"
                                  objectFit="contain"
                                />
                              </Box>
                              <VStack spacing={3} align="start" w="full">
                                <Text fontSize="lg" fontWeight="semibold" color="gray.800">
                                  Guidelines
                                </Text>
                                <Text fontSize="md" color="gray.700" lineHeight="1.8" fontWeight="normal">
                                  Provide the patient successively with guidance through daily tips on how they can more easily manage their fluid intake.
                                </Text>
                              </VStack>
                            </VStack>
                          </Box>
                        </Box>
                      </VStack>
                </Box>

                    {/* Results Section */}
                <Box
                      ref={resultsRef}
                  data-section="results"
                  opacity={resultsInView || isMobile ? 1 : 0}
                  transform={resultsInView || isMobile ? 'translateY(0)' : 'translateY(20px)'}
                  transition={isMobile ? "none" : "opacity 0.6s ease-out, transform 0.6s ease-out"}
                    >
                      <VStack align="start" spacing={6} pt={8}>
                        <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                          Results
                        </Text>
                        <Box pl={4} mb={4}>
                          <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                            • <Text as="span" fontWeight="semibold">Observation:</Text> Patients often skipped daily logging because it felt repetitive.
                            <br />• <Text as="span" fontWeight="semibold">Decision:</Text> I introduced streak tracking, daily guidance, and quick edit flows to make logging lighter and more rewarding.
                            <br />• <Text as="span" fontWeight="semibold">Impact:</Text> The feature launched as part of the rebranded d.CARE app, was adopted by patients, and described as "fun," "useful," and "super." The design patterns developed here are now influencing other patient-facing features.
                          </Text>
                        </Box>
                      </VStack>
                </Box>


              </>
            ) : project.title === 'Smarter customer portal' ? (
              <>
                {/* TL;DR Section */}
                <Box
                  ref={tlDrRef}
                  data-section="tl-dr"
                  opacity={tlDrInView ? 1 : 0}
                  transform={tlDrInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <Box
                    bg="#F8FAFC"
                    border="1px solid"
                    borderColor="#E2E8F0"
                    borderRadius="xl"
                    p={6}
                    mb={6}
                  >
                    <Text fontSize="lg" fontWeight="bold" color="black" mb={3}>
                      TL;DR
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.7" fontWeight="normal">
                          I created a proof of concept for Alfa Laval's customer portal, My Pages, to centralize product documentation, service, and support. I noticed customers struggled with scattered information and unclear service flows, so I introduced a concept built on prioritized hypotheses, user personas, and prototyped flows. The PoC was well received, adopted internally, and later moved into Alfa Laval's production pipeline.
                    </Text>
                  </Box>
                </Box>

                {/* Background Section */}
                <Box
                  ref={backgroundRef}
                  data-section="background"
                  opacity={backgroundInView ? 1 : 0}
                  transform={backgroundInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Background
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      Alfa Laval is a global leader in heat transfer, separation, and fluid handling. Their products are highly technical and regulated, meaning customers rely heavily on documentation and after-sales support.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I observed that customers often struggled to find relevant information, order spare parts, or book service. Support was fragmented and slow, leading to frustration and inefficiency. Alfa Laval wanted a portal to solve this: giving customers an overview of their products, documentation, and related services in one place.
                    </Text>
                  </VStack>
                </Box>

                {/* My Role Section */}
                <Box
                  ref={roleRef}
                  data-section="role"
                  opacity={roleInView ? 1 : 0}
                  transform={roleInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      My role
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      As the sole designer, I was responsible for:
                    </Text>
                    <Box pl={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Planning and facilitating a shortened design sprint
                        <br />• Collaborating with stakeholders to define needs and scope
                        <br />• Creating user personas and mapping pain points
                        <br />• Developing hypotheses to guide an MVP vision
                        <br />• UX/UI design and prototyping of key portal flows
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Challenge Section */}
                <Box
                  ref={challengeRef}
                  data-section="challenge"
                  opacity={challengeInView ? 1 : 0}
                  transform={challengeInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Challenge
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      There was no unified customer portal. Customers faced:
                    </Text>
                    <Box pl={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Scattered product information
                        <br />• Unclear booking flows for service or spare parts
                        <br />• Limited support availability, often via phone queues
                      </Text>
                    </Box>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mt={4}>
                      The challenge was to explore how digitization could improve these areas and strengthen Alfa Laval's relationship with customers.
                    </Text>
                  </VStack>
                </Box>

                {/* Process and solution Section */}
                <Box
                  ref={processRef}
                  data-section="process"
                  opacity={processInView ? 1 : 0}
                  transform={processInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                  style={{ width: '100%' }}
                >
                  <VStack align="start" spacing={6} pt={8} w="full">
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Process and solution
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      <Text as="span" fontWeight="semibold">Research & alignment</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I met with stakeholders to clarify scope and helped facilitate a 3-day design sprint (shortened from the usual 5) to gather insights quickly. During the sprint, I contributed to exercises that shaped the direction and then created user personas to ground our decisions in realistic customer needs.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Concept & prototyping</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      From the sprint, I identified three main hypotheses:
                    </Text>
                    <Box pl={4} mb={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Centralized documentation would make compliance and traceability simpler.
                        <br />• Simplified service booking would reduce friction and errors.
                        <br />• Integrated support would provide faster, more relevant help.
                      </Text>
                    </Box>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I decided to prototype these hypotheses into flows directly, focusing on a product overview, registration, and accessory ordering. This made abstract needs tangible and gave stakeholders a clear vision of an MVP.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Design & systems</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I created conceptual flows in Figma that balanced functional clarity with a scalable structure. Each design mapped back to a user need and a prioritized hypothesis.
                    </Text>
                  </VStack>
                </Box>

                {/* Video Section */}
                <VStack spacing={12} align="center" pt={16} w="full">
                  {/* Webshop Video */}
                  <Box w="full" borderRadius="xl" overflow="hidden" position="relative">
                    <video 
                      controls 
                      preload="metadata" 
                      poster={getPublicUrl('IMAGES', 'images/webshop_thumbnail.webp', 'w=800,h=450,fit=cover,format=webp')}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block'
                      }}
                    >
                      <source src={getPublicUrl('VIDEOS', 'movies/webshop_web.mp4', 'quality=80,format=mp4')} type="video/mp4" />
                      Your browser does not support the video tag.
                    </video>
                  </Box>

                  {/* Register Product Video */}
                  <Box w="full" borderRadius="xl" overflow="hidden" position="relative">
                    <video 
                      controls 
                      preload="metadata" 
                      poster={getPublicUrl('IMAGES', 'images/register_product_thumbnail.webp', 'w=800,h=450,fit=cover,format=mp4')}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block'
                      }}
                    >
                      <source src={getPublicUrl('VIDEOS', 'movies/register product_web.mp4', 'quality=80,format=mp4')} type="video/mp4" />
                      Your browser does not support the video tag.
                    </video>
                  </Box>
                </VStack>

                {/* Results Section */}
                <Box
                  ref={resultsRef}
                  data-section="results"
                  opacity={resultsInView ? 1 : 0}
                  transform={resultsInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Results
                    </Text>
                    <Box pl={4} mb={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • <Text as="span" fontWeight="semibold">Observation:</Text> Customers struggled with scattered information and unclear service booking, while Alfa Laval lacked a unified portal.
                        <br />• <Text as="span" fontWeight="semibold">Decision:</Text> I supported the facilitation of a 3-day sprint and took ownership of turning the outcomes into personas and prototyped flows.
                        <br />• <Text as="span" fontWeight="semibold">Impact:</Text> The PoC was well received, adopted internally, and gradually moved into the production pipeline. It set the foundation for a scalable customer portal and was more ambitious than originally expected.
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Conclusion Text */}
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.6s forwards"}
                >
                  <VStack align="start" spacing={6} pt={8}>

                  </VStack>
                </Box>
              </>
            ) : project.title === 'Tool rentals made digital' ? (
              <>
                {/* TL;DR Section */}
                <Box
                  ref={tlDrRef}
                  data-section="tl-dr"
                  opacity={tlDrInView ? 1 : 0}
                  transform={tlDrInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <Box
                    bg="#F8FAFC"
                    border="1px solid"
                    borderColor="#E2E8F0"
                    borderRadius="xl"
                    p={6}
                    mb={6}
                  >
                    <Text fontSize="lg" fontWeight="bold" color="black" mb={3}>
                      TL;DR
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.7" fontWeight="normal">
                      I designed Clas Ohlson's digital rental experience from the ground up. With no existing online flow, only scattered in-store pilots, I noticed requirements were broad and unclear. To reduce risk, I decided to move directly into hi-fi prototypes in Figma, giving stakeholders something concrete to react to. The service launched in Sweden, Norway, and Finland using nearly all of my delivered designs, showing the impact of fast, collaborative design under pressure.
                    </Text>
                  </Box>
                </Box>

                {/* Clas Collage Image */}
                <Box w="full" borderRadius="3xl" overflow="hidden" mb={8}>
                  <Image
                    src={getPublicUrl('IMAGES', 'images/clascollage.webp', 'w=1200,h=800,fit=cover,format=webp')}
                    alt="Clas Ohlson Rental Service Collage"
                    w="full"
                    h="auto"
                    objectFit="contain"
                  />
                </Box>

                {/* Background Section */}
                <Box
                  ref={backgroundRef}
                  data-section="background"
                  opacity={backgroundInView ? 1 : 0}
                  transform={backgroundInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Background
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      Clas Ohlson is one of Scandinavia's largest home improvement chains with more than 230 stores. Since 2016, they had offered tool rentals in a few pilot stores, but the service was in-store only and difficult to scale.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      With growing demand for renting instead of owning — and sustainability as a strategic driver — Clas Ohlson wanted to expand tool rentals into a full digital service. The initiative, Rent at Clas, aimed to let customers book tools online and enable staff to manage bookings efficiently, while supporting business goals like add-on sales (e.g. detergent with a carpet cleaner), satisfaction, and rental volume.
                    </Text>
                  </VStack>
                </Box>

                {/* My Role Section */}
                <Box
                  ref={roleRef}
                  data-section="role"
                  opacity={roleInView ? 1 : 0}
                  transform={roleInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      My role
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      I was the main designer, responsible for:
                    </Text>
                    <Box pl={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Reviewing existing pilots and requirements with product managers
                        <br />• Defining booking and management flows from scratch
                        <br />• Designing and prototyping hi-fi screens in Figma
                        <br />• Iterating quickly with stakeholders under tight timelines
                        <br />• Preparing detailed developer handoff with states and interaction notes
                        <br />• Balancing consistency through a hybrid design system during an ongoing rebrand
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Challenge Section */}
                <Box
                  ref={challengeRef}
                  data-section="challenge"
                  opacity={challengeInView ? 1 : 0}
                  transform={challengeInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Challenge
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      There was no existing digital rental journey to build on — only fragmented store processes and a list of loosely defined requirements. Key challenges were:
                    </Text>
                    <Box pl={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Defining a customer booking flow and staff management tool from scratch
                        <br />• Working with limited time and high expectations for launch
                        <br />• Designing during an ongoing rebrand, where the style guide was not yet finalized
                        <br />• Supporting business KPIs such as rental volume, add-on sales, and satisfaction
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Process and solution Section */}
                <Box
                  ref={processRef}
                  data-section="process"
                  opacity={processInView ? 1 : 0}
                  transform={processInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                  style={{ width: '100%' }}
                >
                  <VStack align="start" spacing={6} pt={8} w="full">
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Process and solution
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      <Text as="span" fontWeight="semibold">Research & alignment</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I started by reviewing pilots and related services like Clas Fixare to identify patterns. My observation was that requirements were scattered, which risked slowing progress. To create focus, I worked with stakeholders to map user stories and prioritize them against KPIs.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Concept & prototyping</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      Given the deadline, I decided to skip low-fidelity exploration and design directly in hi-fi. This gave stakeholders something tangible within days, enabling fast feedback and alignment. I shared interactive Figma prototypes that covered full booking and staff flows, which helped reveal gaps and refine priorities early.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Design & systems</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      Because of the rebrand, I built a hybrid system that combined current components with upcoming visual identity. This ensured consistency and allowed the project to move forward without waiting for the new system to finalize.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Delivery & validation</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I prepared a developer-ready Figma handoff with flows, states, and interaction notes to reduce uncertainty. Validation was limited by the pandemic, so I adapted by combining stakeholder reviews with lightweight remote testing, ensuring the designs were robust enough to launch.
                    </Text>
                  </VStack>
                </Box>

                {/* Video and Image Section */}
                <VStack spacing={12} align="center" pt={16} w="full">
                  {/* Video */}
                  <Box w="full" borderRadius="xl" overflow="hidden" position="relative">
                    <video 
                      controls 
                      preload="metadata" 
                      poster={getPublicUrl('IMAGES', 'images/clasrental_thumbnail.webp', 'w=800,h=450,fit=cover,format=webp')}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block'
                      }}
                    >
                      <source src={getPublicUrl('VIDEOS', 'movies/clasrental.mp4', 'quality=80,format=mp4')} type="video/mp4" />
                      Your browser does not support the video tag.
                    </video>
                  </Box>

                  {/* Store Staff UI Image */}
                  <Box w="full" borderRadius="xl" overflow="hidden" bg="white">
                    <Image
                      src={getPublicUrl('IMAGES', 'images/storestaffui.webp', 'w=800,h=600,fit=cover,format=webp')}
                      alt="Store Staff UI Interface"
                      w="full"
                      h="auto"
                      objectFit="contain"
                    />
                  </Box>
                </VStack>

                {/* Results Section */}
                <Box
                  ref={resultsRef}
                  data-section="results"
                  opacity={resultsInView ? 1 : 0}
                  transform={resultsInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Results
                    </Text>
                    <Box pl={4} mb={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • <Text as="span" fontWeight="semibold">Observation:</Text> There was no existing digital rental journey, and requirements were scattered. Staff also struggled with fragmented processes in the pilots.
                        <br />• <Text as="span" fontWeight="semibold">Decision:</Text> I moved directly to hi-fi prototypes in Figma, designed streamlined flows for both customers and staff, and created a hybrid design system to keep momentum during the rebrand.
                        <br />• <Text as="span" fontWeight="semibold">Impact:</Text> The service launched in September 2020 across Sweden, Norway, and Finland using nearly all of my delivered designs. Customers could book tools online, staff could manage rentals smoothly, and the solution helped Clas Ohlson expand rentals at scale under tight deadlines.
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Conclusion Text */}
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.6s forwards"}
                >
                  <VStack align="start" spacing={6} pt={8}>

                  </VStack>
                </Box>
              </>
            ) : project.title === 'Simplifying energy reports' ? (
              <>
                {/* TL;DR Section */}
                <Box
                  ref={tlDrRef}
                  data-section="tl-dr"
                  opacity={tlDrInView ? 1 : 0}
                  transform={tlDrInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <Box
                    bg="#F8FAFC"
                    border="1px solid"
                    borderColor="#E2E8F0"
                    borderRadius="xl"
                    p={6}
                    mb={6}
                  >
                    <Text fontSize="lg" fontWeight="bold" color="black" mb={3}>
                      TL;DR
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.7" fontWeight="normal">
                          I designed a new reporting feature for Modity's customer portal to make complex energy trading data clearer and more actionable. I noticed that customers struggled to reconcile invoices with the limited data available, so I created modular portfolio reports with monthly and yearly breakdowns. The feature was implemented in the live portal and praised by both Modity and their customers for turning a highly complex domain into something simple and useful.
                    </Text>
                  </Box>
                </Box>

                {/* Background Section */}
                <Box
                  ref={backgroundRef}
                  data-section="background"
                  opacity={backgroundInView ? 1 : 0}
                  transform={backgroundInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Background
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      Modity is one of Sweden's leading energy traders, helping companies manage their electricity and gas needs.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      They had a customer portal, but it lacked a comprehensive reporting feature. Customers wanted to see their total electricity purchase outcomes, break them down into detailed reports, and compare those reports directly against invoices. Without this, analysis and reconciliation required time-consuming manual work.
                    </Text>
                  </VStack>
                </Box>

                {/* My Role Section */}
                <Box
                  ref={roleRef}
                  data-section="role"
                  opacity={roleInView ? 1 : 0}
                  transform={roleInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      My role
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      I was the sole designer on the project, responsible for:
                    </Text>
                    <Box pl={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • Collaborating with business stakeholders, PM, and engineers
                        <br />• Researching the energy trading domain to understand complexity
                        <br />• Facilitating workshops to define requirements
                        <br />• Interviewing customers and translating findings into user stories
                        <br />• UX/UI design, wireframing, and prototyping in Figma
                        <br />• Running user feedback sessions and iterating on designs
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Challenge Section */}
                <Box
                  ref={challengeRef}
                  data-section="challenge"
                  opacity={challengeInView ? 1 : 0}
                  transform={challengeInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Challenge
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      The main challenge was the complexity of the energy trading domain, which was completely new to me. To create value, I had to understand enough of the domain to design reports that customers could actually use without being overwhelmed.
                    </Text>
                  </VStack>
                </Box>

                {/* Process and solution Section */}
                <Box
                  ref={processRef}
                  data-section="process"
                  opacity={processInView ? 1 : 0}
                  transform={processInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                  style={{ width: '100%' }}
                >
                  <VStack align="start" spacing={6} pt={8} w="full">
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Process and solution
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3}>
                      <Text as="span" fontWeight="semibold">Research & alignment</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I started with stakeholder workshops to clarify requirements and success criteria. I observed that different teams had very different priorities, which risked creating a bloated solution. To avoid this, I focused the design direction around concrete customer tasks like reconciling invoices and tracking purchase outcomes.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Concept & prototyping</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I interviewed customers to capture how they currently managed reporting and turned those insights into user stories. Rather than jumping straight into polished screens, I decided to begin with low-fidelity wireframes. This allowed me to simplify the structure of reports before layering on visual detail.
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal" mb={3} mt={4}>
                      <Text as="span" fontWeight="semibold">Design & iteration</Text>
                    </Text>
                    <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                      I prototyped flows for modular portfolio reports in Figma, showing both overviews and detailed breakdowns. I scheduled feedback sessions with users and stakeholders, iterating on clarity and reducing jargon. The final design presented data in a clear, scannable format that supported both quick checks and deep dives.
                    </Text>
                  </VStack>
                </Box>

                {/* Video Section */}
                <VStack spacing={12} align="center" pt={16} w="full">
                  <Box w="full" borderRadius="xl" overflow="hidden" position="relative">
                    <video 
                      controls 
                      preload="metadata" 
                      poster={getPublicUrl('IMAGES', 'images/modity_thumbnail.webp', 'w=800,h=450,fit=cover,format=webp')}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block'
                      }}
                    >
                      <source src={getPublicUrl('VIDEOS', 'movies/modity_web.mp4', 'quality=80,format=mp4')} type="video/mp4" />
                      Your browser does not support the video tag.
                    </video>
                  </Box>
                </VStack>

                {/* Results Section */}
                <Box
                  ref={resultsRef}
                  data-section="results"
                  opacity={resultsInView ? 1 : 0}
                  transform={resultsInView ? 'translateY(0)' : 'translateY(20px)'}
                  transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                >
                  <VStack align="start" spacing={6} pt={8}>
                    <Text fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }} fontWeight="medium" color="#3575D9" lineHeight="1.2">
                      Results
                    </Text>
                    <Box pl={4} mb={4}>
                      <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.700" lineHeight="1.8" fontWeight="normal">
                        • <Text as="span" fontWeight="semibold">Observation:</Text> Customers struggled to reconcile invoices because the portal lacked clear, detailed reporting.
                        <br />• <Text as="span" fontWeight="semibold">Decision:</Text> I simplified requirements into core tasks, created wireframes to handle domain complexity, and iterated based on direct user feedback.
                        <br />• <Text as="span" fontWeight="semibold">Impact:</Text> The new portfolio reporting feature was implemented in the live portal. Customers could now run their own analyses, compare reports to invoices, and save time on manual work. Modity praised the solution for translating complex requirements into a simple, useful interface delivered in a short timeframe.
                      </Text>
                    </Box>
                  </VStack>
                </Box>

                {/* Conclusion Text */}
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.6s forwards"}
                >
                  <VStack align="start" spacing={6} pt={8}>

                  </VStack>
                </Box>
              </>
            ) : (
              <>
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.6s forwards"}
                >
                  <Text fontSize="lg" fontWeight="medium" color="black">
                    Project Overview
                  </Text>
                </Box>
                
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.7s forwards"}
                >
                  <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.600" lineHeight="1.7" fontWeight="light">
                    This project involved extensive user research and iterative design processes. We conducted multiple rounds of user testing to ensure the final solution met both business requirements and user needs. The design system we created has since been adopted across multiple products in the portfolio.
                  </Text>
                </Box>
                
                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.8s forwards"}
                >
                  <Text fontSize={{ base: 'md', lg: 'lg' }} color="gray.600" lineHeight="1.7" fontWeight="light">
                    Our approach focused on understanding the user journey from initial discovery to final conversion. We mapped out pain points, created user personas, and developed wireframes that addressed the core user needs. The final design was tested with real users across different devices and screen sizes.
                  </Text>
                </Box>

                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 0.9s forwards"}
                >
                  <VStack align="start" spacing={4} pt={4}>
                    <Text fontSize="lg" fontWeight="medium" color="black">
                      Project Outcomes
                    </Text>
                    <Text fontSize="md" color="gray.600" lineHeight="1.7">
                      • Improved user engagement through intuitive navigation design
                      <br />• Reduced task completion time with streamlined workflows
                      <br />• Achieved high user satisfaction scores in post-launch surveys
                      <br />• Successfully launched across multiple platforms with consistent experience
                    </Text>
                  </VStack>
                </Box>

                <Box
                  opacity={isClosing ? 1 : 0}
                  transform={isClosing ? "translateY(0)" : "translateY(20px)"}
                  animation={isClosing ? "contentSlideOut 0.3s ease-in forwards" : "contentSlideIn 0.6s ease-out 1.0s forwards"}
                >
                  <VStack align="start" spacing={4} pt={4}>
                    <Text fontSize="lg" fontWeight="medium" color="black">
                      Technical Implementation
                    </Text>
                    <Text fontSize="md" color="gray.600" lineHeight="1.7">
                      The project was built using modern web technologies including React, TypeScript, and a component-based architecture. We implemented responsive design principles, accessibility features, and performance optimizations to ensure the best user experience across all devices.
                    </Text>
                  </VStack>
                </Box>
              </>
            )}
              </VStack>
              )}
            </Container>
        </Box>
    </Box>
  )
}


// ---------- Skimmable header for recruiters and design leads ----------
// Facts are taken from each case study's own "My role" and "Results" text.
const CASE_FACTS: Record<string, { role: string; company: string; outcome: string }> = {
  'Engaging health tracking': {
    role: 'Lead designer',
    company: 'Diaverum (d.CARE app)',
    outcome: 'Launched in the rebranded d.CARE app',
  },
  'Smarter customer portal': {
    role: 'Sole designer',
    company: 'Alfa Laval',
    outcome: 'Proof of concept moved into production pipeline',
  },
  'Tool rentals made digital': {
    role: 'Main designer',
    company: 'Clas Ohlson',
    outcome: 'Launched in Sweden, Norway and Finland',
  },
  'Simplifying energy reports': {
    role: 'Sole designer',
    company: 'Modity',
    outcome: 'Implemented in the live customer portal',
  },
}

function CaseGlance({ title, timeline }: { title: string; timeline: string }) {
  const facts = CASE_FACTS[title]
  if (!facts) return null
  const items = [
    { label: 'Role', value: facts.role },
    { label: 'Company', value: facts.company },
    { label: 'Timeline', value: timeline },
    { label: 'Outcome', value: facts.outcome },
  ]
  return (
    <Box maxW="1000px" mx="auto" w="full" mt={10}>
      <Grid
        templateColumns={{ base: '1fr 1fr', md: 'repeat(4, 1fr)' }}
        gap={{ base: 5, md: 6 }}
        py={{ base: 5, md: 6 }}
        borderTop="1px solid"
        borderBottom="1px solid"
        borderColor="gray.200"
      >
        {items.map((it) => (
          <Box key={it.label}>
            <Text fontSize="xs" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase" color="gray.500" mb={1.5}>
              {it.label}
            </Text>
            <Text fontSize={{ base: 'sm', md: 'md' }} color="gray.900" lineHeight="1.4">
              {it.value}
            </Text>
          </Box>
        ))}
      </Grid>
    </Box>
  )
}

// ---------- Easier reading in the case body ----------
// Same look as before (blue headings, grey TL;DR box), with three small
// typographic changes: comfortable line length, sub-headings that sit with
// their paragraph, and a Results box that mirrors the TL;DR at the top.
const CASE_READING_SX = {
  // Bold sub-headings ("Research & alignment") belong to the text below them.
  '& [data-section] .chakra-stack > p:has(> span:only-child)': {
    marginTop: '20px !important',
    marginBottom: '-12px !important',
  },
  '& [data-section] .chakra-stack > p:first-of-type:has(> span:only-child)': {
    marginTop: '0 !important',
  },
  // Results: same quiet box as the TL;DR, so a reader can skim top and bottom.
  '& > [data-section="results"]': { width: '100%' },
  '& > [data-section="results"] > .chakra-stack': {
    width: '100%',
    bg: '#F8FAFC',
    border: '1px solid',
    borderColor: '#E2E8F0',
    borderRadius: 'xl',
    p: { base: 5, md: 6 },
    mt: 8,
    gap: 4,
  },
  '& > [data-section="results"] > .chakra-stack > div': { pl: 0, mb: 0 },
} as const
