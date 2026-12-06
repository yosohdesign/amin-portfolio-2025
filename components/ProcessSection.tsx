'use client'

import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  useColorModeValue,
  Grid,
  GridItem,
} from '@chakra-ui/react'
import { useEffect, useState, useRef } from 'react'

export default function ProcessSection() {
  const textColor = useColorModeValue('gray.600', 'gray.300')
  const accentColor = useColorModeValue('ksh.500', 'ksh.400')
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const animationRef = useRef<HTMLDivElement>(null)

  // Intersection Observer for appear animation (separate from scroll logic)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    )

    if (animationRef.current) {
      observer.observe(animationRef.current)
    }

    return () => observer.disconnect()
  }, [])

  const processSteps = [
    {
      step: '01',
      title: 'Research & alignment',
      description: 'Every project starts by clarifying the problem space. I work with stakeholders, review existing research, and talk to users to uncover needs and challenges. I also map existing structures and competitor offerings to identify gaps and opportunities. This makes sure priorities are clear and the team is aligned on what success should look like for both the users and the business.'
    },
    {
      step: '02', 
      title: 'Concept & prototyping',
      description: 'Once we know what to solve, I turn insights into user stories, flows, and wireframes. Depending on the complexity, I create anything from quick sketches to high-fidelity prototypes in Figma. I test concepts early with users and stakeholders to refine direction before investing heavily. This helps reduce risk, save time, and build confidence that we are moving in the right direction.'
    },
    {
      step: '03',
      title: 'Design & systems',
      description: 'I create designs that balance usability with business and brand needs. Work is documented in Figma and connected to design systems for consistency and scalability. I adapt designs to new brand directions, technical constraints, and accessibility requirements so the experience works for everyone. The goal is always a design that feels clear to users, supports the business, and can grow over time.'
    },
    {
      step: '04',
      title: 'Delivery & validation',
      description: 'I work side by side with engineers during handoff, adding specifications and interaction notes so designs are clear to build. After launch, I check how the solution works in practice through user feedback and lightweight testing. The aim is to capture insights quickly and feed them back into the design so the product continues to create value after release.'
    }
  ]

  // Calculate scroll progress for smooth rolling animation
  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return
      
      const container = containerRef.current
      const containerTop = container.offsetTop
      const scrollPosition = window.scrollY
      const windowHeight = window.innerHeight
      
      // Get section heights based on screen size
      const isMobile = window.innerWidth < 1024 // lg breakpoint
      const sectionHeight = isMobile ? 420 : 320
      
      // Calculate which section we're currently in and progress within it
      let currentSection = 0
      let progress = 0
      
      for (let i = 0; i < processSteps.length; i++) {
        const sectionTop = containerTop + (i * sectionHeight)
        const sectionBottom = sectionTop + sectionHeight
        
        // More precise trigger points - start transition when section is actually visible
        if (scrollPosition >= sectionTop && scrollPosition < sectionBottom) {
          currentSection = i
          // Calculate progress within this section (0 to 1)
          const sectionStart = sectionTop
          const sectionEnd = sectionBottom
          progress = Math.max(0, Math.min(1, (scrollPosition - sectionStart) / (sectionEnd - sectionStart)))
          break
        }
        
        // If we're past the last section, stay at the last step (04)
        if (i === processSteps.length - 1 && scrollPosition >= sectionBottom) {
          currentSection = i
          progress = 1
        }
      }
      
      // Calculate overall scroll progress (0 to 3 for smooth transition from 1 to 4)
      // Cap it at 3 to stay at "04" when past the last section
      const overallProgress = Math.min(3, currentSection + progress)
      setScrollProgress(overallProgress)
    }

    window.addEventListener('scroll', handleScroll)
    window.addEventListener('resize', handleScroll) // Handle resize/rotation
    handleScroll() // Initial call
    
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [processSteps.length])

  // Generate all digits for smooth scroll-based rolling animation
  const generateDigits = () => {
    const digits = []
    for (let i = 1; i <= 4; i++) {
      // Calculate position based on scroll progress
      // As scrollProgress goes from 0 to 3, we want to show smooth transition from 1 to 4
      const targetPosition = i - 1 // 0, 1, 2, 3
      const currentPosition = scrollProgress
      
      // Calculate how far each digit should be from center
      const offset = (targetPosition - currentPosition) * 100
      
      // Determine if this is the current active number
      const isActive = Math.abs(offset) < 25 // Consider active when very close to center
      
      // Scroll-based opacity: fade based on how close we are to the target position
      // When scrollProgress is exactly at the target position, opacity is 1
      // As we scroll away, opacity smoothly decreases
      const distanceFromTarget = Math.abs(currentPosition - targetPosition)
      const opacity = Math.max(0, 1 - distanceFromTarget * 1.5)
      
      digits.push(
        <Text
          key={i}
          fontSize={{ base: '9xl', '2xl': '11xl' }}
          fontWeight="bold"
          color={isActive ? "#3575D9" : "blue.400"} // Custom blue when active
          opacity={opacity}
          lineHeight="1"
          fontFamily="var(--font-outfit), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
          letterSpacing="tight"
          position="absolute"
          top="50%"
          left="50%"
          transform={`translate(-50%, -50%) translateY(${offset}%)`}
          transition="none" // Remove transition for instant scroll response
          textAlign="center"
          w="full"
          pointerEvents="none" // Prevent any interaction issues
        >
          {i}
        </Text>
      )
    }
    return digits
  }

  return (
    <Box py={20} bg="white" id="process" ref={containerRef}>
      <Container maxW="container.2xl" px={{ base: 4, lg: 8 }}>
        <VStack spacing={16} align="stretch">
          {/* Section Header */}
          <VStack spacing={6} align="start" ref={animationRef}>
            <Heading
              as="h2"
              fontWeight="normal"
              color="gray.900"
              letterSpacing="-0.03em"
              lineHeight="1"
              fontSize={{ base: '4xl', lg: '5xl', xl: '6xl' }}
              opacity={isVisible ? 1 : 0}
              transform={isVisible ? 'translateY(0)' : 'translateY(20px)'}
              transition="opacity 0.6s ease-out, transform 0.6s ease-out"
            >
              My process
            </Heading>
          </VStack>

          {/* Process Steps */}
          <Box position="relative" ref={containerRef}>
            <Grid
              templateColumns={{ base: '1fr', lg: '280px 1fr', '2xl': '400px 1fr' }}
              gap={{ base: 0, lg: 8, '2xl': 24 }}
              alignItems="start"
            >
              {/* Sticky Number Container */}
              <GridItem
                position="sticky"
                top="20vh"
                h="320px"
                display={{ base: 'none', lg: 'flex' }}
                alignItems="center"
                justifyContent="center"
                zIndex={10}
                opacity={isVisible ? 1 : 0}
                transform={isVisible ? 'translateY(0)' : 'translateY(20px)'}
                transition="opacity 0.6s ease-out, transform 0.6s ease-out"
                transitionDelay="0.1s"
              >
                <Box position="relative" w="full" h="full" display="flex" alignItems="center" justifyContent="center">
                  {/* First Digit (0) - Always visible */}
                  <Text
                    fontSize={{ base: '9xl', '2xl': '11xl' }}
                    fontWeight="bold"
                    color="blue.400"
                    opacity="0.25"
                    lineHeight="1"
                    fontFamily="var(--font-outfit), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
                    letterSpacing="tight"
                    position="absolute"
                    left={{ base: '35%', lg: '36%', '2xl': '40%' }}
                    transform="translateX(-50%)"
                    w="120px"
                    textAlign="center"
                  >
                    0
                  </Text>
                  
                  {/* Second Digit - Scroll-based rolling animation container */}
                  <Box 
                    position="absolute"
                    left={{ base: '65%', lg: '64%', '2xl': '60%' }}
                    transform="translateX(-50%)"
                    w="120px"
                    h="120px"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    overflow="hidden"
                  >
                    {generateDigits()}
                  </Box>
                </Box>
              </GridItem>

              {/* Process Steps Content */}
              <GridItem>
                {processSteps.map((step, index) => {
                  // Determine if this section is currently active
                  // Use a more generous threshold for mobile to ensure proper activation
                  const isSectionActive = scrollProgress >= index && scrollProgress < index + 1.2
                  
                  // Additional mobile-specific activation check for more precise control
                  const [isMobileActive, setIsMobileActive] = useState(false)
                  const sectionRef = useRef<HTMLDivElement>(null)
                  
                  useEffect(() => {
                    const checkMobileActivation = () => {
                      if (!sectionRef.current) return
                      
                      const rect = sectionRef.current.getBoundingClientRect()
                      const windowHeight = window.innerHeight
                      const sectionCenter = rect.top + rect.height / 2
                      const viewportCenter = windowHeight / 2
                      
                      // Consider section active when its center is within the viewport center ± 100px
                      const isActive = Math.abs(sectionCenter - viewportCenter) < 100
                      setIsMobileActive(isActive)
                    }
                    
                    checkMobileActivation()
                    window.addEventListener('scroll', checkMobileActivation)
                    window.addEventListener('resize', checkMobileActivation)
                    
                    return () => {
                      window.removeEventListener('scroll', checkMobileActivation)
                      window.removeEventListener('resize', checkMobileActivation)
                    }
                  }, [])
                  
                  // Use mobile-specific activation on mobile devices
                  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024
                  const finalIsActive = isMobile ? isMobileActive : isSectionActive
                  
                  const isLastSection = index === processSteps.length - 1
                  
                  return (
                    <Box
                      key={index}
                      ref={sectionRef}
                      minH={{ base: "420px", lg: "320px" }}
                      display="flex"
                      flexDirection="column"
                      justifyContent="center"
                      borderTop="2px solid"
                      borderTopColor={finalIsActive ? "#3575D9" : "gray.200"}
                      borderBottom={isLastSection ? "2px solid" : "none"}
                      borderBottomColor={isLastSection ? "gray.200" : "transparent"}
                      position="relative"
                      transition="border-top-color 0.3s ease"
                      py={{ base: 8, lg: 12 }}
                    >
                      {/* Mobile Step Number */}
                      <Text
                        fontSize="7xl"
                        fontWeight="bold"
                        lineHeight="1"
                        fontFamily="var(--font-outfit), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
                        letterSpacing="tight"
                        mb={4}
                        display={{ base: 'block', lg: 'none' }}
                      >
                        <Text as="span" color="blue.400" opacity="0.25">0</Text>
                        <Text as="span" color={finalIsActive ? "#3575D9" : "blue.400"} opacity={finalIsActive ? 1 : 0.25} transition="color 0.3s ease, opacity 0.3s ease">
                          {step.step === '01' ? '1' : step.step === '02' ? '2' : step.step === '03' ? '3' : '4'}
                        </Text>
                      </Text>

                      {/* Content */}
                      <VStack align="start" spacing={8} w="full" pt={{ base: 8, lg: 0 }} pb={{ base: 6, lg: 0 }}>
                        <Heading
                          as="h3"
                          size="lg"
                          fontWeight="medium"
                          color="black"
                          lineHeight="1.3"
                          fontSize={{ base: 'xl', md: '2xl', lg: '3xl' }}
                        >
                          {step.title}
                        </Heading>
                        <VStack align="start" spacing={6} w="full">
                          <Text
                            fontSize={{ base: 'lg', md: 'xl' }}
                            color={textColor}
                            lineHeight="1.8"
                            w="full"
                            fontWeight="light"
                          >
                            {step.description}
                          </Text>
                        </VStack>
                      </VStack>
                    </Box>
                  )
                })}
              </GridItem>
            </Grid>
          </Box>
        </VStack>
      </Container>
    </Box>
  )
}
