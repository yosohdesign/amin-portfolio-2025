'use client'

import {
  Box,
  Container,
  Grid,
  GridItem,
  Heading,
  Text,
  VStack,
  Button,
  useColorModeValue,
  useDisclosure,
  Icon,
  HStack,
  Link,
} from '@chakra-ui/react'
import { Sparkle, ArrowDown } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import FloatingNavbar from './FloatingNavbar'
import Gallery from './Gallery'
import RoleMatcherModal from './RoleMatcherModal'
import { getPublicUrl } from '@/lib/storage'

export default function HeroSection() {
  const textColor = useColorModeValue('gray.600', 'gray.300')
  const [isVisible, setIsVisible] = useState(false)
  const { isOpen: isRoleMatchOpen, onOpen: onRoleMatchOpen, onClose: onRoleMatchClose } = useDisclosure()

  // Trigger animations on component mount
  useEffect(() => {
    // Small delay to ensure smooth entrance
    const timer = setTimeout(() => setIsVisible(true), 200)
    return () => clearTimeout(timer)
  }, [])

  const galleryImages = {
    left: [
      getPublicUrl('IMAGES', 'images/gallery/Gallery 01.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 03.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 05.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 07.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 09.webp', 'w=400,h=500,fit=cover,format=webp,q=85')
    ],
    right: [
      getPublicUrl('IMAGES', 'images/gallery/Gallery 02.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 04.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 06.webp', 'w=400,h=500,fit=cover,format=webp,q=85'),
      getPublicUrl('IMAGES', 'images/gallery/Gallery 08.webp', 'w=400,h=500,fit=cover,format=webp,q=85')
    ]
  }

  // Simple preloading for better performance
  useEffect(() => {
    if (isVisible) {
      const allImages = [...galleryImages.left, ...galleryImages.right]
      allImages.forEach(src => {
        const img = new Image()
        img.src = src
      })
    }
  }, [isVisible, galleryImages])

  return (
    <>
      {/* Floating Navbar for scroll state - positioned outside transformed container */}
      <Box position="fixed" top="20px" left="50%" zIndex={1000} transform="translateX(-50%)">
        <FloatingNavbar />
      </Box>

      <Box 
        h={{ base: "auto", lg: "100vh" }}
        bg="white" 
        display="flex" 
        alignItems={{ base: "start", lg: "center" }}
        position="relative"
        overflow={{ base: "visible", lg: "hidden" }}
      >


        <Container maxW="container.2xl" px={{ base: 4, lg: 8 }} h={{ base: "auto", lg: "100vh" }}>
          <Grid
            templateColumns={{ base: '1fr', lg: '1fr 1fr' }}
            gap={12}
            alignItems={{ base: "start", lg: "center" }}
            h={{ base: "auto", lg: "100vh" }}
          >
            {/* Left Column - Text Content */}
            <GridItem>
              <Box 
                display={{ base: 'none', lg: 'block' }}
                opacity={isVisible ? 1 : 0}
                transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                transitionDelay="0.1s"
              >
                <FloatingNavbar isHero={true} />
              </Box>
              <VStack align="start" spacing={6} mt={12}>
                <Text
                  fontSize={{ base: "2xl", "2xl": "2.2rem" }}
                  color="gray.500"
                  fontWeight="medium"
                  pl={{ base: 0, lg: 2 }}
                  opacity={isVisible ? 1 : 0}
                  transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                  transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                  transitionDelay="0.2s"
                >
                  Amin Yosoh
                </Text>
                <Heading
                  as="h1"
                  fontSize={{ base: "52px", md: "72px", lg: "88px", xl: "104px", "2xl": "112px" }}
                  fontWeight="normal"
                  color="gray.900"
                  lineHeight="1.0"
                  letterSpacing="-0.035em"
                  opacity={isVisible ? 1 : 0}
                  transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                  transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                  transitionDelay="0.4s"
                >
                  Product Designer
                </Heading>
                <Text
                  fontSize={{ base: "xl", "2xl": "1.375rem" }}
                  color={textColor}
                  lineHeight="1.7"
                  maxW="lg"
                  mt={6}
                  fontWeight="light"
                  opacity={isVisible ? 1 : 0}
                  transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                  transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                  transitionDelay="0.6s"
                >
                  Designing with clarity and intent, I bring structure to complex problems and create experiences people can rely on.
                </Text>
                
                {/* Role Match */}
                <VStack
                  align="start"
                  spacing={3}
                  pt={2}
                  opacity={isVisible ? 1 : 0}
                  transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                  transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                  transitionDelay="0.8s"
                >
                  <HStack spacing={{ base: 3, md: 5 }} flexWrap="wrap" rowGap={3}>
                    <Button
                      onClick={onRoleMatchOpen}
                      className="role-match-button"
                      bg="white"
                      color="gray.900"
                      borderRadius="xl"
                      h={{ base: '52px', lg: '56px' }}
                      px={7}
                      fontSize="lg"
                      fontWeight="medium"
                      leftIcon={<Sparkle size={20} weight="fill" className="role-match-icon" />}
                      _hover={{ bg: 'gray.50', transform: 'translateY(-1px)' }}
                      _active={{ transform: 'translateY(0)' }}
                    >
                      Role match me
                    </Button>
                    <Link
                      href="#projects"
                      onClick={(e) => {
                        e.preventDefault()
                        document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' })
                      }}
                      display="inline-flex"
                      alignItems="center"
                      gap={2}
                      fontSize="lg"
                      fontWeight="medium"
                      color="gray.600"
                      _hover={{ color: 'gray.900', textDecoration: 'none' }}
                      sx={{ '& svg': { transition: 'transform 0.25s ease' }, '&:hover svg': { transform: 'translateY(3px)' } }}
                    >
                      See my work <ArrowDown size={18} />
                    </Link>
                  </HStack>
                  <Text fontSize="sm" color="gray.500">
                    Hiring? Paste a job ad and get an honest fit check in seconds.
                  </Text>
                </VStack>
              </VStack>
            </GridItem>

            {/* Right Column - Staggered Gallery */}
            <GridItem>
              <Box
                opacity={isVisible ? 1 : 0}
                transform={isVisible ? 'translateY(0)' : 'translateY(30px)'}
                transition="opacity 0.8s ease-out, transform 0.8s ease-out"
                transitionDelay="0.7s"
              >
                <Gallery 
                  images={galleryImages} 
                  isVisible={isVisible} 
                />
              </Box>
            </GridItem>
          </Grid>
        </Container>
      </Box>
      
      {/* Role Matcher Modal */}
      <RoleMatcherModal isOpen={isRoleMatchOpen} onClose={onRoleMatchClose} />
    </>
  )
}
