'use client'

import {
  Box,
  Container,
  VStack,
  Heading,
  Text,
  Button,
  HStack,
  Flex,
  Link,
  useColorModeValue,
} from '@chakra-ui/react'
import { Envelope } from '@phosphor-icons/react'
import { useEffect, useState, useRef } from 'react'

export default function ContactSection() {
  const textColor = useColorModeValue('gray.600', 'gray.300')
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Add a small delay to ensure the animation is visible
          setTimeout(() => setIsVisible(true), 100)
        }
      },
      {
        threshold: 0.2,
        rootMargin: '0px 0px -50px 0px'
      }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  const handleEmailClick = () => {
    const subject = 'Please send CV'
    const body = 'Please send CV.\n\nI would appreciate if you could include:\n- Your name and company/organization\n- The role or position you\'re hiring for\n- Why you\'re interested in my background\n- Any specific requirements or questions you have\n\nThank you for your interest.'
    const mailtoLink = `mailto:yosoh.amin@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    window.open(mailtoLink)
  }

  return (
    <Box pt={32} pb={10} bg="gray.50" id="contact" ref={sectionRef}>
      <Container maxW="container.2xl" px={{ base: 4, lg: 8 }}>
        <VStack spacing={12} align="center" textAlign="center">
          {/* Main CTA */}
          <VStack spacing={6}>
            <Heading
              as="h2"
              fontWeight="normal"
              color="gray.900"
              letterSpacing="-0.03em"
              fontSize={{ base: '2xl', md: '3xl', lg: '4xl', xl: '5xl' }}
              lineHeight="1.2"
              opacity={isVisible ? 1 : 0}
              transform={isVisible ? 'translateY(0)' : 'translateY(40px)'}
              transition="opacity 0.8s ease-out, transform 0.8s ease-out"
              transitionDelay="0.1s"
            >
              Curious about the rest?
            </Heading>
            <Text
              fontSize={{ base: 'lg', md: 'xl' }}
              color={textColor}
              lineHeight="1.7"
              maxW="md"
              fontWeight="light"
              opacity={isVisible ? 1 : 0}
              transform={isVisible ? 'translateY(0)' : 'translateY(40px)'}
              transition="opacity 0.8s ease-out, transform 0.8s ease-out"
              transitionDelay="0.3s"
            >
              I can't share everything here, but I'd be glad to share my full background and experience.
            </Text>
          </VStack>

          {/* Actions */}
          <HStack
            spacing={3}
            flexWrap="wrap"
            justify="center"
            rowGap={3}
            opacity={isVisible ? 1 : 0}
            transform={isVisible ? 'translateY(0)' : 'translateY(40px)'}
            transition="opacity 0.8s ease-out, transform 0.8s ease-out"
            transitionDelay="0.5s"
          >
            <Button
              bg="gray.900"
              color="white"
              borderRadius="lg"
              h="52px"
              px={6}
              fontSize={{ base: 'md', lg: 'lg' }}
              fontWeight="medium"
              leftIcon={<Envelope size={20} weight="regular" />}
              _hover={{ bg: 'gray.700', transform: 'translateY(-1px)' }}
              onClick={handleEmailClick}
            >
              Request CV
            </Button>
            <Button
              as="a"
              href="https://linkedin.com/in/aminyosoh"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              bg="white"
              color="gray.800"
              border="1px solid"
              borderColor="gray.400"
              borderRadius="lg"
              h="52px"
              px={6}
              py={3}
              _hover={{ bg: 'gray.50', borderColor: 'gray.500', transform: 'translateY(-1px)' }}
            >
              <svg width="80" height="20" viewBox="0 0 147 37" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path fillRule="evenodd" clipRule="evenodd" d="M113.019 0C111.521 0 110.25 1.19408 110.25 2.66351V34.3365C110.25 35.8077 111.083 37 112.581 37H143.9C145.4 37 147 35.8077 147 34.3365V2.66351C147 1.19408 145.837 0 144.337 0H113.019ZM118.125 4.625C119.938 4.625 121.406 6.10324 121.406 7.92857C121.406 9.7539 119.938 11.2321 118.125 11.2321C116.312 11.2321 114.844 9.7539 114.844 7.92857C114.844 6.10324 116.312 4.625 118.125 4.625ZM21.8784 4.75573C20.1407 4.75573 18.7236 6.1772 18.7236 7.92854C18.7236 9.67987 20.1407 11.1013 21.8784 11.1013C23.6179 11.1013 25.0264 9.67987 25.0264 7.92854C25.0264 6.1772 23.6179 4.75573 21.8784 4.75573ZM0 5.28571V31.7143H15.75V26.4286H5.25V5.28571H0ZM49 5.28571V31.7143H54.25V22.9048L60.7236 31.7143H66.9204L59.5 22.0823L66.5 14.0952H60.375L54.25 21.1429V5.28571H49ZM99.75 5.28571V16.1944H99.6987C98.6295 14.8941 96.8618 13.875 94.0181 13.875C89.4243 13.875 85.7124 17.4987 85.7124 22.9254C85.7124 28.6216 89.479 31.9345 93.854 31.9345C97.0635 31.9345 98.9571 30.8872 100.047 29.6151H100.099V31.7143H105V5.28571H99.75ZM38.7393 13.875C35.9848 13.875 33.7547 15.2659 33.0005 16.6349H32.9459V14.0952H28V31.7143H33.25V23.2523C33.25 20.6042 34.5075 18.5 37.1465 18.5C39.32 18.5 40.25 20.3043 40.25 22.8979V31.7143H45.5V21.9343C45.5 17.2512 44.026 13.875 38.7393 13.875ZM75.6499 13.875C69.6702 13.875 66.5 17.3976 66.5 22.5125C66.5 28.2704 69.9993 31.9345 75.4961 31.9345C79.6156 31.9345 82.1663 30.4909 83.4053 28.8753L80.1377 26.2083C79.4307 27.1756 77.8635 28.4107 75.5815 28.4107C72.967 28.4107 71.8282 26.5536 71.4834 25.0349L71.4561 24.4912H83.9043C83.9043 24.4912 84.0001 23.8979 84.0001 23.2971C84.0001 17.2907 80.8142 13.875 75.6499 13.875ZM134.989 13.875C140.276 13.875 141.75 16.6997 141.75 21.9343V31.7143H136.5V22.8979C136.5 20.5545 135.57 18.5 133.396 18.5C130.757 18.5 129.5 20.2994 129.5 23.2523V31.7143H124.25V14.0952H129.196V16.6349H129.25C130.005 15.2659 132.235 13.875 134.989 13.875ZM19.25 14.0952V31.7143H24.5V14.0952H19.25ZM115.5 14.0952H120.75V31.7143H115.5V14.0952ZM75.4927 17.3988C77.6277 17.3988 78.9832 19.284 78.9482 21.1429H71.4561C71.5978 19.3968 72.9517 17.3988 75.4927 17.3988ZM95.3374 17.8393C98.3422 17.8393 100.099 19.8542 100.099 22.86C100.099 25.7848 98.3422 27.9702 95.3374 27.9702C92.3362 27.9702 90.6514 25.7266 90.6514 22.86C90.6514 19.9952 92.3362 17.8393 95.3374 17.8393Z" fill="#0A66C2"/>
                              </svg>
            </Button>
          </HStack>
        </VStack>

        {/* Footer */}
        <Flex
          as="footer"
          mt={28}
          pt={6}
          borderTop="1px solid"
          borderColor="gray.200"
          direction={{ base: 'column', md: 'row' }}
          justify="space-between"
          align={{ base: 'center', md: 'center' }}
          gap={3}
          color="gray.500"
          fontSize="sm"
        >
          <Text fontSize="sm" color="gray.500">© {new Date().getFullYear()} Amin Yosoh · Product Designer</Text>
          <HStack spacing={6}>
            <Link href="mailto:yosoh.amin@gmail.com" _hover={{ color: 'gray.900' }}>Email</Link>
            <Link href="https://linkedin.com/in/aminyosoh" isExternal _hover={{ color: 'gray.900' }}>LinkedIn</Link>
            <Link
              href="#"
              onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              _hover={{ color: 'gray.900' }}
            >
              Back to top ↑
            </Link>
          </HStack>
        </Flex>
      </Container>
    </Box>
  )
}
